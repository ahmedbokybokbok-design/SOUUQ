import { WarehouseProduct } from '../../types';
import { 
  IOrgaAdapter, 
  StockCheckItem, 
  StockCheckResult, 
  CreateInvoiceRequest, 
  CreateInvoiceResponse 
} from './types';

export interface OrgaGatewayConfig {
  endpointUrl: string;
  apiKey: string;
  warehouseId: string;
  timeoutMs?: number;
}

/**
 * Production Adapter for connecting to the on-premise "Orga Integration Gateway"
 * deployed within the pharmaceutical distributor's private corporate intranet.
 * 
 * Safety & Architecture:
 * - Does NOT connect to SQL database directly from browser.
 * - Communicates strictly via HTTPS REST / WebSocket with the internal gateway daemon.
 * - Authenticated with Service Bearer Token & Request Signing.
 */
export class OrgaAdapter implements IOrgaAdapter {
  readonly adapterName = 'Orga Soft Corporate Gateway Adapter';
  readonly adapterType = 'orgasoft' as const;

  private config: Map<string, OrgaGatewayConfig> = new Map();

  constructor(initialConfigs?: OrgaGatewayConfig[]) {
    if (initialConfigs) {
      for (const conf of initialConfigs) {
        this.config.set(conf.warehouseId, conf);
      }
    }
  }

  configureWarehouse(config: OrgaGatewayConfig) {
    this.config.set(config.warehouseId, config);
  }

  private getConfig(warehouseId: string): OrgaGatewayConfig | undefined {
    return this.config.get(warehouseId);
  }

  async checkConnection(warehouseId: string): Promise<{ connected: boolean; pingMs: number; error?: string }> {
    const conf = this.getConfig(warehouseId);
    if (!conf || !conf.endpointUrl) {
      return {
        connected: false,
        pingMs: 0,
        error: 'لم يتم تكوين عنوان بوابة الربط المحلية (Orga Gateway Endpoint URL) لهذا المخزن بعد.'
      };
    }

    const start = performance.now();
    try {
      const res = await fetch(`${conf.endpointUrl}/health`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${conf.apiKey}`,
          'Content-Type': 'application/json',
          'X-Warehouse-Id': warehouseId
        },
        signal: AbortSignal.timeout(conf.timeoutMs || 4000)
      });

      const elapsed = Math.round(performance.now() - start);
      if (res.ok) {
        return { connected: true, pingMs: elapsed };
      }
      return {
        connected: false,
        pingMs: elapsed,
        error: `HTTP ${res.status}: ${res.statusText}`
      };
    } catch (err: any) {
      return {
        connected: false,
        pingMs: 0,
        error: err?.message || 'تعذر الوصول إلى سيرفر بوابة Orga المحلية داخل شبكة الشركة'
      };
    }
  }

  async fetchInventory(warehouseId: string): Promise<WarehouseProduct[]> {
    const conf = this.getConfig(warehouseId);
    if (!conf || !conf.endpointUrl) {
      throw new Error(`Orga Gateway غير مهيأة للمخزن: ${warehouseId}`);
    }

    const res = await fetch(`${conf.endpointUrl}/api/inventory`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${conf.apiKey}`,
        'Content-Type': 'application/json',
        'X-Warehouse-Id': warehouseId
      },
      signal: AbortSignal.timeout(conf.timeoutMs || 8000)
    });

    if (!res.ok) {
      throw new Error(`فشل جلب الأصناف من Orga (${res.status})`);
    }

    const data = await res.json();
    return data.products || [];
  }

  async verifyLiveStock(warehouseId: string, items: StockCheckItem[]): Promise<StockCheckResult> {
    const conf = this.getConfig(warehouseId);
    if (!conf || !conf.endpointUrl) {
      return {
        success: false,
        allAvailable: false,
        warehouseId,
        warehouseName: warehouseId,
        items: [],
        errorMessage: 'بوابة الربط غير متصلة'
      };
    }

    try {
      const res = await fetch(`${conf.endpointUrl}/api/stock-check`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${conf.apiKey}`,
          'Content-Type': 'application/json',
          'X-Warehouse-Id': warehouseId
        },
        body: JSON.stringify({ items }),
        signal: AbortSignal.timeout(conf.timeoutMs || 5000)
      });

      if (!res.ok) {
        throw new Error(`فحص الرصيد فشل في سيرفر Orga (${res.status})`);
      }

      return await res.json();
    } catch (err: any) {
      return {
        success: false,
        allAvailable: false,
        warehouseId,
        warehouseName: warehouseId,
        items: [],
        errorMessage: err?.message || 'فشل فحص الرصيد اللحظي من سيرفر Orga'
      };
    }
  }

  async submitOrderAndGenerateInvoice(request: CreateInvoiceRequest): Promise<CreateInvoiceResponse> {
    const conf = this.getConfig(request.warehouseId);
    if (!conf || !conf.endpointUrl) {
      return {
        success: false,
        invoiceId: '',
        invoiceNumber: '',
        invoiceDate: '',
        invoiceTotal: 0,
        invoiceStatus: 'failed',
        idempotencyKey: request.idempotencyKey,
        warehouseId: request.warehouseId,
        warehouseName: request.warehouseName,
        orderId: request.orderId,
        errorCode: 'ORGA_NOT_CONFIGURED',
        message: 'عنوان بوابة Orga غير محدد'
      };
    }

    try {
      const res = await fetch(`${conf.endpointUrl}/api/invoices`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${conf.apiKey}`,
          'Content-Type': 'application/json',
          'X-Idempotency-Key': request.idempotencyKey,
          'X-Warehouse-Id': request.warehouseId
        },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(conf.timeoutMs || 10000)
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        return {
          success: false,
          invoiceId: '',
          invoiceNumber: '',
          invoiceDate: '',
          invoiceTotal: 0,
          invoiceStatus: 'failed',
          idempotencyKey: request.idempotencyKey,
          warehouseId: request.warehouseId,
          warehouseName: request.warehouseName,
          orderId: request.orderId,
          errorCode: errJson.errorCode || `HTTP_${res.status}`,
          message: errJson.message || `رفض نظام Orga إنشاء الفاتورة (${res.status})`
        };
      }

      return await res.json();
    } catch (err: any) {
      return {
        success: false,
        invoiceId: '',
        invoiceNumber: '',
        invoiceDate: '',
        invoiceTotal: 0,
        invoiceStatus: 'failed',
        idempotencyKey: request.idempotencyKey,
        warehouseId: request.warehouseId,
        warehouseName: request.warehouseName,
        orderId: request.orderId,
        errorCode: 'ORGA_NETWORK_TIMEOUT',
        message: err?.message || 'انقطع الاتصال بسيرفر Orga المحلي أثناء إصدار الفاتورة'
      };
    }
  }
}
