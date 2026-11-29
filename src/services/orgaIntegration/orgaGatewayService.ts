import { 
  Warehouse, 
  WarehouseProduct, 
  IntegrationConnection, 
  SyncLog, 
  Invoice, 
  Order 
} from '../../types';
import { 
  IOrgaAdapter, 
  StockCheckItem, 
  StockCheckResult, 
  CreateInvoiceRequest, 
  CreateInvoiceResponse 
} from './types';
import { MockOrgaAdapter } from './MockOrgaAdapter';
import { OrgaAdapter } from './OrgaAdapter';

type ChangeListener = () => void;

class OrgaGatewayService {
  private mockAdapter: MockOrgaAdapter;
  private realAdapter: OrgaAdapter;
  private currentMode: 'mock' | 'orgasoft' = 'mock';

  private connections: Map<string, IntegrationConnection> = new Map();
  private syncLogs: SyncLog[] = [];
  private invoices: Invoice[] = [];
  private listeners: Set<ChangeListener> = new Set();
  private isAutoSyncRunning = false;
  private autoSyncInterval: any = null;

  constructor() {
    this.mockAdapter = new MockOrgaAdapter();
    this.realAdapter = new OrgaAdapter();
    this.initConnections();
  }

  private initConnections() {
    const defaultWarehouses: { id: string; name: string }[] = [
      { id: 'wh-ibn-sina', name: 'شركة ابن سينا فارما' },
      { id: 'wh-united-pharm', name: 'الشركة المتحدة للصيادلة (UCP)' },
      { id: 'wh-pharma-overseas', name: 'شركة فارما أوفرسيز' },
      { id: 'wh-el-nile', name: 'مخزن النيل للأدوية والمستلزمات' },
    ];

    const now = new Date().toISOString();
    for (const w of defaultWarehouses) {
      this.connections.set(w.id, {
        warehouseId: w.id,
        warehouseName: w.name,
        type: 'orgasoft',
        status: 'connected',
        lastSyncAt: now,
        lastHeartbeatAt: now,
        pingMs: 18,
        productsCount: 9,
      });
    }

    // Add initial success sync logs
    this.syncLogs.push({
      id: `sync-log-${Date.now()}-1`,
      warehouseId: 'wh-ibn-sina',
      warehouseName: 'شركة ابن سينا فارما',
      type: 'inventory_sync',
      status: 'completed',
      startedAt: new Date(Date.now() - 360000).toISOString(),
      completedAt: new Date(Date.now() - 358000).toISOString(),
      recordsProcessed: 9,
    });
  }

  getAdapter(): IOrgaAdapter {
    return this.currentMode === 'orgasoft' ? this.realAdapter : this.mockAdapter;
  }

  getMode(): 'mock' | 'orgasoft' {
    return this.currentMode;
  }

  setMode(mode: 'mock' | 'orgasoft') {
    this.currentMode = mode;
    this.notify();
  }

  getMockAdapter(): MockOrgaAdapter {
    return this.mockAdapter;
  }

  subscribe(listener: ChangeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach(fn => {
      try { fn(); } catch (e) { console.error(e); }
    });
  }

  getConnections(): IntegrationConnection[] {
    return Array.from(this.connections.values());
  }

  getConnection(warehouseId: string): IntegrationConnection | undefined {
    return this.connections.get(warehouseId);
  }

  getSyncLogs(): SyncLog[] {
    return [...this.syncLogs].sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
  }

  pruneOldSyncLogs(cutoffIso: string): number {
    const cutoffMs = new Date(cutoffIso).getTime();
    const before = this.syncLogs.length;
    this.syncLogs = this.syncLogs
      .filter(log => new Date(log.startedAt).getTime() >= cutoffMs)
      .slice(0, 100);
    const removed = before - this.syncLogs.length;
    if (removed > 0) this.notify();
    return removed;
  }

  getInvoices(): Invoice[] {
    return [...this.invoices].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  /**
   * Ping and check health of warehouse Orga gateway
   */
  async pingWarehouse(warehouseId: string): Promise<IntegrationConnection> {
    const conn = this.connections.get(warehouseId);
    if (!conn) throw new Error('المخزن غير مسجل في بوابة الربط');

    const adapter = this.getAdapter();
    const result = await adapter.checkConnection(warehouseId);
    
    conn.status = result.connected ? 'connected' : 'error';
    conn.lastHeartbeatAt = new Date().toISOString();
    conn.pingMs = result.pingMs;
    conn.errorMessage = result.error;
    
    this.notify();
    return conn;
  }

  /**
   * Pulls latest stock and prices directly from Orga local server
   */
  async syncWarehouse(warehouseId: string): Promise<{ products: WarehouseProduct[]; log: SyncLog }> {
    const conn = this.connections.get(warehouseId);
    const warehouseName = conn ? conn.warehouseName : warehouseId;
    
    if (conn) {
      conn.status = 'syncing';
      this.notify();
    }

    const logId = `sync-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const startedAt = new Date().toISOString();

    const syncLog: SyncLog = {
      id: logId,
      warehouseId,
      warehouseName,
      type: 'inventory_sync',
      status: 'started',
      startedAt,
      recordsProcessed: 0,
    };
    this.syncLogs.unshift(syncLog);
    if (this.syncLogs.length > 100) {
      this.syncLogs.length = 100;
    }
    this.notify();

    try {
      const adapter = this.getAdapter();
      const products = await adapter.fetchInventory(warehouseId);
      const now = new Date().toISOString();

      syncLog.status = 'completed';
      syncLog.completedAt = now;
      syncLog.recordsProcessed = products.length;

      if (conn) {
        conn.status = 'connected';
        conn.lastSyncAt = now;
        conn.lastHeartbeatAt = now;
        conn.productsCount = products.length;
        conn.errorMessage = undefined;
      }

      this.notify();
      return { products, log: syncLog };
    } catch (err: any) {
      syncLog.status = 'failed';
      syncLog.completedAt = new Date().toISOString();
      syncLog.errorMessage = err?.message || 'فشل الاتصال بسيرفر Orga';

      if (conn) {
        conn.status = 'error';
        conn.errorMessage = syncLog.errorMessage;
      }

      this.notify();
      throw err;
    }
  }

  /**
   * Live Stock Verification right before order placement
   * Mandatory requirement #7: Don't rely on cached values!
   */
  async verifyLiveStock(warehouseId: string, items: StockCheckItem[]): Promise<StockCheckResult> {
    const adapter = this.getAdapter();
    return await adapter.verifyLiveStock(warehouseId, items);
  }

  /**
   * Automated Order Submission & Orga Invoice Issuance
   * Mandatory requirement #10, #11, #16, #17
   */
  async submitOrderAndGenerateInvoice(
    order: Order, 
    idempotencyKey: string,
    buyerTaxNumber?: string
  ): Promise<CreateInvoiceResponse> {
    if (!order.warehouseId) {
      return {
        success: false,
        invoiceId: '',
        invoiceNumber: '',
        invoiceDate: '',
        invoiceTotal: 0,
        invoiceStatus: 'failed',
        idempotencyKey,
        warehouseId: '',
        warehouseName: '',
        orderId: order.orderId,
        errorCode: 'INVALID_WAREHOUSE',
        message: 'الطلب ليس موجهاً لمخزن معتمد'
      };
    }

    const request: CreateInvoiceRequest = {
      idempotencyKey,
      orderId: order.orderId,
      purchaseGroupId: order.purchaseGroupId || order.orderId,
      buyerPharmacyId: order.buyerPharmacyId,
      buyerPharmacyName: order.buyerPharmacyName,
      buyerPhone: order.buyerPhone,
      buyerAddress: order.buyerAddress,
      buyerTaxNumber,
      warehouseId: order.warehouseId,
      warehouseName: order.warehouseName || order.sellerPharmacyName,
      items: order.items.map(i => ({
        productId: i.productId,
        productCode: i.productCode || i.productId,
        name: i.name,
        companyName: i.companyName,
        unit: i.unit,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        discount: i.discount || 0,
        netPrice: i.unitPrice,
        totalPrice: i.totalPrice,
      })),
      subtotal: order.subtotal,
      discountTotal: order.discount || 0,
      netTotal: order.netTotal,
      deliveryNotes: order.deliveryNotes,
    };

    const adapter = this.getAdapter();
    const res = await adapter.submitOrderAndGenerateInvoice(request);

    // If invoice was successfully issued by Orga, record official reference
    if (res.success && res.invoiceNumber) {
      const invRecord: Invoice = {
        id: `inv-rec-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        orderId: order.orderId,
        purchaseGroupId: order.purchaseGroupId,
        warehouseId: order.warehouseId,
        warehouseName: order.warehouseName || order.sellerPharmacyName,
        buyerPharmacyId: order.buyerPharmacyId,
        buyerPharmacyName: order.buyerPharmacyName,
        invoiceId: res.invoiceId,
        invoiceNumber: res.invoiceNumber,
        invoiceDate: res.invoiceDate,
        itemsCount: order.items.reduce((s, it) => s + it.quantity, 0),
        total: res.invoiceTotal,
        status: res.invoiceStatus as any,
        idempotencyKey,
        createdAt: new Date().toISOString(),
      };
      
      // Avoid duplicate local records and bound memory size
      if (!this.invoices.some(i => i.idempotencyKey === idempotencyKey)) {
        this.invoices.unshift(invRecord);
        if (this.invoices.length > 200) {
          this.invoices.length = 200;
        }
      }

      // Log the sync event
      this.syncLogs.unshift({
        id: `sync-inv-${Date.now()}`,
        warehouseId: order.warehouseId,
        warehouseName: order.warehouseName || order.sellerPharmacyName,
        type: 'invoice_write',
        status: 'completed',
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        recordsProcessed: 1,
      });
      if (this.syncLogs.length > 100) {
        this.syncLogs.length = 100;
      }

      this.notify();
    } else {
      // Log failure
      this.syncLogs.unshift({
        id: `sync-inv-err-${Date.now()}`,
        warehouseId: order.warehouseId,
        warehouseName: order.warehouseName || order.sellerPharmacyName,
        type: 'invoice_write',
        status: 'failed',
        startedAt: new Date().toISOString(),
        completedAt: new Date().toISOString(),
        recordsProcessed: 0,
        errorMessage: res.message || 'فشل اعتماد الفاتورة في Orga',
      });
      if (this.syncLogs.length > 100) {
        this.syncLogs.length = 100;
      }
      this.notify();
    }

    return res;
  }
}

export const orgaGateway = new OrgaGatewayService();
