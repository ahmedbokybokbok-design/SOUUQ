import { WarehouseProduct, SyncLog, Invoice, IntegrationConnection } from '../../types';

export interface StockCheckItem {
  productCode: string;
  requestedQuantity: number;
}

export interface StockCheckItemResult {
  productCode: string;
  name: string;
  requestedQuantity: number;
  availableQuantity: number;
  isAvailable: boolean;
  message?: string;
}

export interface StockCheckResult {
  success: boolean;
  allAvailable: boolean;
  warehouseId: string;
  warehouseName: string;
  items: StockCheckItemResult[];
  errorMessage?: string;
}

export interface InvoiceOrderItem {
  productId: string;
  productCode: string;
  name: string;
  companyName?: string;
  unit?: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  netPrice: number;
  totalPrice: number;
}

export interface CreateInvoiceRequest {
  idempotencyKey: string;
  orderId: string;
  purchaseGroupId: string;
  buyerPharmacyId: string;
  buyerPharmacyName: string;
  buyerPhone?: string;
  buyerAddress?: string;
  buyerTaxNumber?: string;
  warehouseId: string;
  warehouseName: string;
  items: InvoiceOrderItem[];
  subtotal: number;
  discountTotal: number;
  netTotal: number;
  deliveryNotes?: string;
}

export interface CreateInvoiceResponse {
  success: boolean;
  invoiceId: string;
  invoiceNumber: string;
  invoiceDate: string;
  invoiceTotal: number;
  invoiceStatus: 'issued' | 'draft' | 'pending' | 'failed';
  idempotencyKey: string;
  warehouseId: string;
  warehouseName: string;
  orderId: string;
  isIdempotentReplay?: boolean;
  message?: string;
  errorCode?: string;
}

export interface IOrgaAdapter {
  readonly adapterName: string;
  readonly adapterType: 'orgasoft' | 'api' | 'mock';
  
  checkConnection(warehouseId: string): Promise<{ connected: boolean; pingMs: number; error?: string }>;
  
  fetchInventory(warehouseId: string): Promise<WarehouseProduct[]>;
  
  verifyLiveStock(warehouseId: string, items: StockCheckItem[]): Promise<StockCheckResult>;
  
  submitOrderAndGenerateInvoice(request: CreateInvoiceRequest): Promise<CreateInvoiceResponse>;
  
  simulateStockChange?(warehouseId: string, productCode: string, newQuantity: number): void;
}
