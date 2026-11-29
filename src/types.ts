export type Role = 'pharmacy' | 'warehouse' | 'admin';

export type AccountStatus = 'pending' | 'active' | 'rejected' | 'disabled';

export interface Pharmacy {
  pharmacyId: string;
  name: string;
  ownerName: string;
  phone: string;
  normalizedPhone?: string;
  governorate: string;
  area: string;
  address: string;
  latitude?: number;
  longitude?: number;
  licenseNumber?: string;
  commercialRegister?: string;
  rejectionReason?: string;
  reviewedAt?: string;
  status: AccountStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface Warehouse {
  id: string;
  name: string;
  phone: string;
  normalizedPhone?: string;
  address: string;
  governorate: string;
  area: string;
  status: AccountStatus;
  integrationType: 'orgasoft' | 'api' | 'mock' | 'manual';
  deliveryCoverage?: string;
  minOrderValue?: number;
  rating?: number;
  createdAt: string;
  updatedAt?: string;
  password?: string;
  managerName?: string;
}

export interface User {
  userId: string;
  name: string;
  email?: string;
  emailLower?: string;
  phone: string;
  normalizedPhone?: string;
  password?: string;
  role: Role;
  pharmacyId?: string;
  warehouseId?: string;
  governorate?: string;
  area?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  licenseNumber?: string;
  rejectionReason?: string;
  status: AccountStatus;
  createdAt: string;
  updatedAt?: string;
}

export type ProductCategory = 'medicines' | 'cosmetics' | 'supplies' | 'stagnant' | 'deals';

export type ProductStatus = 'available' | 'paused' | 'sold_out' | 'deleted';

export interface Product {
  productId: string;
  sellerPharmacyId: string;
  sellerPharmacyName: string;
  sellerGovernorate?: string;
  sellerArea?: string;
  sellerLat?: number;
  sellerLng?: number;
  name: string;
  imageUrl: string;
  category: ProductCategory;
  quantity: number;
  originalPrice?: number;
  sellingPrice: number;
  discount: number; // percentage (0-100)
  notes?: string;
  status: ProductStatus;
  createdAt: string;
}

export interface WarehouseProduct {
  id: string; // warehouseId + '_' + productCode
  warehouseId: string;
  warehouseName: string;
  productCode: string;
  barcode?: string;
  name: string;
  companyName: string;
  unit: string;
  quantity: number;
  sellingPrice: number; // Official retail price
  discount: number; // Discount percentage e.g. 25
  netPrice: number; // Net wholesale purchase price for pharmacy
  bonus?: string; // e.g. "10+1 بونص"
  minOrder?: number;
  deliveryEstimate?: string;
  status: 'available' | 'out_of_stock' | 'paused';
  lastUpdatedAt: string;
}

export interface GroupedMedicineOffer {
  productCode: string;
  barcode?: string;
  name: string;
  companyName: string;
  unit: string;
  imageUrl?: string;
  offersCount: number;
  bestNetPrice: number;
  highestDiscount: number;
  totalStockAvailable: number;
  offers: WarehouseProduct[];
  bestPriceOffer: WarehouseProduct;
  highestDiscountOffer: WarehouseProduct;
  highestStockOffer: WarehouseProduct;
}

export interface CartItem {
  productId: string;
  productCode?: string;
  barcode?: string;
  sourceType: 'warehouse' | 'pharmacy';
  warehouseId?: string;
  warehouseName?: string;
  sellerPharmacyId: string;
  sellerPharmacyName: string;
  sellerGovernorate?: string;
  sellerArea?: string;
  sellerLat?: number;
  sellerLng?: number;
  name: string;
  companyName?: string;
  unit?: string;
  imageUrl: string;
  quantity: number;
  price: number;
  originalPrice?: number;
  discount?: number;
  maxAvailable: number;
  addedAt: string;
}

export type OrderStatus = 
  | 'pending' 
  | 'received' 
  | 'processing' 
  | 'confirmed'
  | 'invoiced' 
  | 'shipping' 
  | 'delivered' 
  | 'completed' 
  | 'rejected' 
  | 'error' 
  | 'cancelled';

export type IntegrationStatus = 'not_applicable' | 'pending' | 'synced' | 'error';

export type DeliveryMethod = 'delivery_by_platform' | 'shipping_company' | 'pickup_from_seller' | 'warehouse_direct_delivery';

export interface OrderItem {
  productId: string;
  productCode?: string;
  barcode?: string;
  name: string;
  companyName?: string;
  unit?: string;
  quantity: number;
  unitPrice: number;
  discount?: number;
  totalPrice: number;
  imageUrl?: string;
}

export interface OrderStatusEvent {
  status: OrderStatus;
  changedAt: string;
  changedBy?: string;
  note?: string;
}

export interface Order {
  orderId: string;
  purchaseGroupId?: string;
  clientRequestKey?: string;
  sourceType?: 'warehouse' | 'pharmacy';
  buyerPharmacyId: string;
  buyerPharmacyName: string;
  buyerPhone: string;
  buyerGovernorate?: string;
  buyerArea?: string;
  buyerAddress: string;
  buyerLat?: number;
  buyerLng?: number;
  warehouseId?: string;
  warehouseName?: string;
  sellerPharmacyId: string;
  sellerPharmacyName: string;
  sellerPhone: string;
  sellerGovernorate?: string;
  sellerArea?: string;
  sellerAddress?: string;
  sellerLat?: number;
  sellerLng?: number;
  distanceKm?: number;
  isSameArea?: boolean;
  items: OrderItem[];
  subtotal: number;
  discount?: number;
  netTotal: number;
  deliveryFee: number;
  total: number;
  status: OrderStatus;
  statusHistory?: OrderStatusEvent[];
  stockRestored?: boolean;
  integrationStatus?: IntegrationStatus;
  invoiceId?: string;
  invoiceNumber?: string;
  invoiceDate?: string;
  invoiceTotal?: number;
  errorCode?: string;
  errorMessage?: string;
  lastAttemptAt?: string;
  idempotencyKey?: string;
  deliveryMethod?: DeliveryMethod;
  shippingCompany?: string;
  trackingNumber?: string;
  deliveryNotes?: string;
  createdAt: string;
  confirmedAt?: string;
  deliveredAt?: string;
}

export interface OrderGroup {
  purchaseGroupId: string;
  clientRequestKey?: string;
  buyerPharmacyId: string;
  buyerPharmacyName: string;
  orderIds: string[];
  totalAmount: number;
  warehouseCount: number;
  createdAt: string;
}

export interface OperationalEvent {
  id: string;
  category: 'auth' | 'order' | 'orga' | 'firebase' | 'client' | 'security';
  severity: 'info' | 'warning' | 'error';
  message: string;
  code?: string;
  timestamp: string;
}

export interface IntegrationConnection {
  warehouseId: string;
  warehouseName: string;
  type: 'orgasoft' | 'api' | 'mock';
  status: 'connected' | 'syncing' | 'disconnected' | 'error';
  lastSyncAt: string;
  lastHeartbeatAt: string;
  endpointUrl?: string;
  pingMs?: number;
  productsCount?: number;
  errorMessage?: string;
}

export interface SyncLog {
  id: string;
  warehouseId: string;
  warehouseName: string;
  type: 'inventory_sync' | 'stock_check' | 'invoice_write';
  status: 'started' | 'completed' | 'failed';
  startedAt: string;
  completedAt?: string;
  recordsProcessed: number;
  errorMessage?: string;
}

export interface Invoice {
  id: string;
  orderId: string;
  purchaseGroupId?: string;
  warehouseId: string;
  warehouseName: string;
  buyerPharmacyId: string;
  buyerPharmacyName: string;
  invoiceId: string;
  invoiceNumber: string;
  invoiceDate: string;
  itemsCount: number;
  total: number;
  status: 'issued' | 'draft' | 'pending' | 'cancelled';
  idempotencyKey?: string;
  createdAt: string;
}

export interface CosmeticProduct {
  id: string;
  name: string;
  brand: string;
  category: 'skin_care' | 'hair_care' | 'makeup' | 'fragrance' | 'body_care' | 'general';
  sellingPrice: number; // Official retail price
  originalPrice?: number;
  discount: number; // percentage
  netPrice: number; // Wholesale price for pharmacies/warehouses
  quantity: number;
  imageUrl: string;
  description?: string;
  status: 'available' | 'out_of_stock' | 'paused';
  createdAt: string;
}

export interface CleanupSummary {
  lastRunAt: string;
  lastTriggeredBy?: string;
  deletedProducts: number;
  deletedOrders: number;
  deletedOrderGroups: number;
  deletedSyncLogs: number;
  deletedCarts: number;
  totalDeleted: number;
}

export type ActiveTab = 
  | 'home' 
  | 'market' 
  | 'warehouse-market' 
  | 'my-offers' 
  | 'my-orders' 
  | 'account' 
  | 'profile' 
  | 'admin' 
  | 'warehouse-portal'
  | 'warehouse-home'
  | 'warehouse-b2b'
  | 'warehouse-buy-pharmacy'
  | 'cosmetics';
