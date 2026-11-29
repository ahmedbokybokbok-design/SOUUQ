import { 
  User, 
  Pharmacy, 
  Product, 
  CartItem, 
  Order, 
  OrderStatus, 
  DeliveryMethod, 
  ProductCategory,
  Warehouse,
  WarehouseProduct,
  GroupedMedicineOffer,
  OrderGroup,
  IntegrationStatus,
  CosmeticProduct,
  OrderItem,
  AccountStatus,
  CleanupSummary,
  OperationalEvent
} from '../types';
import { 
  INITIAL_PHARMACIES, 
  INITIAL_USERS, 
  INITIAL_PRODUCTS, 
  INITIAL_ORDERS,
  INITIAL_WAREHOUSES
} from '../data/seedData';
import { calculateDistanceKm } from '../utils/distance';
import { hashSecret, verifySecret, isHashedSecret, generateStrongTempPassword } from '../utils/crypto';
import { auth, db, ensureFirebaseAuth, handleFirestoreError, OperationType } from '../lib/firebase';
import { signOut } from 'firebase/auth';
import { 
  collection, 
  doc, 
  getDoc,
  setDoc, 
  deleteDoc, 
  getDocs, 
  query, 
  where, 
  limit,
  writeBatch,
  onSnapshot 
} from 'firebase/firestore';
import { orgaGateway } from './orgaIntegration/orgaGatewayService';

function sanitizeForFirestore(obj: any): any {
  if (obj === undefined) return null;
  if (obj === null || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) {
    return obj.map(sanitizeForFirestore);
  }
  const res: Record<string, any> = {};
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (val !== undefined) {
      res[key] = sanitizeForFirestore(val);
    }
  }
  return res;
}

function normalizeArabicDigits(str: string): string {
  if (!str) return '';
  return str.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString());
}

function normalizeArabicText(str: string): string {
  if (!str) return '';
  return str.trim().toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

export function normalizePhoneKey(phone: string): string {
  const digits = normalizeArabicDigits(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  let clean = digits.replace(/^00+/, '');
  if (clean.startsWith('20') && clean.length >= 12) {
    clean = clean.slice(2);
  }
  return clean.replace(/^0+/, '');
}

let uniqueIdCounter = 0;
function generateUniqueId(prefix: string): string {
  uniqueIdCounter = (uniqueIdCounter + 1) % 46656;
  const ts = Date.now().toString(36).toUpperCase();
  const seq = uniqueIdCounter.toString(36).toUpperCase().padStart(2, '0');
  let rand = '';
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    rand = crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase();
  } else {
    rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  }
  return `${prefix}-${ts}-${rand}${seq}`;
}

export const INITIAL_COSMETICS: CosmeticProduct[] = [];

const STORAGE_KEYS = {
  USERS: 'souq_dawa_users_v10',
  PHARMACIES: 'souq_dawa_pharmacies_v10',
  WAREHOUSES: 'souq_dawa_warehouses_v10',
  WAREHOUSE_PRODUCTS: 'souq_dawa_warehouse_products_v10',
  PRODUCTS: 'souq_dawa_products_v10',
  COSMETICS: 'souq_dawa_cosmetics_v10',
  CARTS: 'souq_dawa_carts_v10',
  ORDERS: 'souq_dawa_orders_v10',
  ORDER_GROUPS: 'souq_dawa_order_groups_v10',
  CURRENT_USER_ID: 'souq_dawa_current_user_id_v10',
  TAB_USER_ID: 'souq_dawa_tab_user_id_v1',
  CLEANUP_META: 'souq_dawa_cleanup_meta_v1',
  CLEANUP_LAST_CHECK: 'souq_dawa_cleanup_last_check_v1',
  SEEDED_FLAG: 'souq_dawa_seeded_v1',
};

const RESERVED_ADMIN_PHONE_KEY = '1000000000';
const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000; // Every 24 hours
const CLEANUP_CHECK_COOLDOWN_MS = 6 * 60 * 60 * 1000; // Avoid checking Firestore more than once per 6h per client
const SOLD_OUT_PRODUCT_TTL_DAYS = 7;
const TERMINAL_ORDER_TTL_DAYS = 30;
const SYNC_LOG_TTL_DAYS = 7;
const STALE_CART_TTL_DAYS = 14;
const MAX_CLEANUP_DELETES_PER_RUN = 180;

const MOCK_PHARMACY_IDS = new Set([
  'pharm-al-noor',
  'pharm-al-shifa',
  'pharm-al-amal',
  'pharm-al-hayat',
  'pharm-al-salam',
  'pharm-al-fayrouz',
  'pharm-platform-admin'
]);

type Listener = () => void;

export interface SliceVersions {
  users: number;
  pharmacies: number;
  warehouses: number;
  products: number;
  cosmetics: number;
  orders: number;
  cart: number;
}

class MarketplaceStore {
  private users: User[] = [...INITIAL_USERS];
  private pharmacies: Pharmacy[] = [...INITIAL_PHARMACIES];
  private warehouses: Warehouse[] = [...INITIAL_WAREHOUSES];
  private warehouseProducts: WarehouseProduct[] = [];
  private products: Product[] = [...INITIAL_PRODUCTS];
  private cosmetics: CosmeticProduct[] = [...INITIAL_COSMETICS];
  private carts: Record<string, CartItem[]> = {};
  private orders: Order[] = [...INITIAL_ORDERS];
  private orderGroups: OrderGroup[] = [];
  private currentUserId: string = '';
  private listeners: Set<Listener> = new Set();
  private isFirebaseConnected = false;
  private deletedProductIds: Set<string> = new Set();
  private deletedPharmacyIds: Set<string> = new Set();
  private deletedOrderIds: Set<string> = new Set();
  private deletedWarehouseProductIds: Set<string> = new Set();
  private persistTimeout: any = null;
  private notifyTimeout: any = null;
  private activeUnsubscribes: (() => void)[] = [];
  private subscribedScopeKey: string = '';
  private lastCleanupSummary: CleanupSummary | null = null;
  private cleanupPromise: Promise<CleanupSummary | null> | null = null;
  private lastPharmaciesFetchAt = 0;
  private isCheckingOut = false;
  private operationalEvents: OperationalEvent[] = [];
  private failedAuthAttempts: { count: number; lockedUntil: number } = { count: 0, lockedUntil: 0 };

  // Scoped partial maps so multi-query listeners (e.g. buyerOrders + sellerOrders) merge without overwriting each other
  private productBuckets: Record<string, Map<string, Product>> = {};
  private orderBuckets: Record<string, Map<string, Order>> = {};

  private sliceVersions: SliceVersions = {
    users: 1,
    pharmacies: 1,
    warehouses: 1,
    products: 1,
    cosmetics: 1,
    orders: 1,
    cart: 1,
  };

  constructor() {
    this.init();
    this.initFirestoreSync();
    // Subscribe to Orga gateway changes so store reacts when live sync completes
    orgaGateway.subscribe(() => {
      this.refreshWarehouseProductsFromOrga();
    });
  }

  public getFirebaseStatus(): boolean {
    return this.isFirebaseConnected;
  }

  public getSliceVersions(): SliceVersions {
    return { ...this.sliceVersions };
  }

  public getLastCleanupSummary(): CleanupSummary | null {
    return this.lastCleanupSummary;
  }

  public recordOperationalEvent(
    category: OperationalEvent['category'],
    severity: OperationalEvent['severity'],
    message: string,
    code?: string
  ) {
    const evt: OperationalEvent = {
      id: generateUniqueId('EVT'),
      category,
      severity,
      message: (message || '').slice(0, 240),
      code,
      timestamp: new Date().toISOString(),
    };
    this.operationalEvents.unshift(evt);
    if (this.operationalEvents.length > 100) {
      this.operationalEvents.length = 100;
    }
  }

  public getOperationalEvents(): OperationalEvent[] {
    return [...this.operationalEvents];
  }

  public getSystemHealthSnapshot() {
    const failedOrders = this.orders.filter(o => o.status === 'error' || o.integrationStatus === 'error').length;
    const pendingApprovals = this.pharmacies.filter(p => p.status === 'pending').length + this.warehouses.filter(w => w.status === 'pending').length;
    const orgaConnections = orgaGateway.getConnections();
    const orgaMode = orgaGateway.getMode();
    const recentErrors = this.operationalEvents.filter(e => e.severity === 'error').length;
    return {
      firebaseConnected: this.isFirebaseConnected,
      orgaMode,
      orgaConnectionsCount: orgaConnections.length,
      failedOrders,
      pendingApprovals,
      recentErrors,
      totalPharmacies: this.pharmacies.length,
      totalWarehouses: this.warehouses.length,
      totalProducts: this.products.length,
      totalOrders: this.orders.length,
      lastCleanup: this.lastCleanupSummary,
    };
  }

  public exportSafeBackupSnapshot(): string {
    const u = this.getCurrentUser();
    if (!u || u.role !== 'admin') {
      throw new Error('يتطلب تصدير النسخة الاحتياطية صلاحية مدير المنصة');
    }
    // Never include plaintext/hashed secrets inside backup exports
    const redactedUsers = this.users.map(({ password: _pw, ...safeUser }) => safeUser);
    const redactedWarehouses = this.warehouses.map(({ password: _pw, ...safeWh }) => safeWh);
    const payload = {
      exportedAt: new Date().toISOString(),
      schemaVersion: '1.0',
      projectId: 'souq2-2f1f0',
      counts: {
        users: redactedUsers.length,
        pharmacies: this.pharmacies.length,
        warehouses: redactedWarehouses.length,
        products: this.products.length,
        cosmetics: this.cosmetics.length,
        orders: this.orders.length,
        orderGroups: this.orderGroups.length,
      },
      collections: {
        users: redactedUsers,
        pharmacies: this.pharmacies,
        warehouses: redactedWarehouses,
        products: this.products,
        cosmetics: this.cosmetics,
        orders: this.orders,
        orderGroups: this.orderGroups,
      },
    };
    return JSON.stringify(payload, null, 2);
  }

  public validateBackupPayload(jsonText: string): { valid: boolean; error?: string; counts?: Record<string, number> } {
    try {
      const parsed = JSON.parse(jsonText);
      if (!parsed || typeof parsed !== 'object' || !parsed.collections) {
        return { valid: false, error: 'صيغة ملف النسخة الاحتياطية غير صالحة أو ينقصها قسم collections' };
      }
      const cols = parsed.collections;
      const requiredArrays = ['pharmacies', 'warehouses', 'products', 'orders'];
      for (const key of requiredArrays) {
        if (!Array.isArray(cols[key])) {
          return { valid: false, error: `الحقل المطلوب (${key}) مفقود أو غير صالح داخل النسخة الاحتياطية` };
        }
      }
      return {
        valid: true,
        counts: {
          pharmacies: cols.pharmacies.length,
          warehouses: cols.warehouses.length,
          products: cols.products.length,
          cosmetics: Array.isArray(cols.cosmetics) ? cols.cosmetics.length : 0,
          orders: cols.orders.length,
        },
      };
    } catch (e: any) {
      return { valid: false, error: `تعذر تحليل ملف JSON: ${e?.message || 'صيغة تالفة'}` };
    }
  }

  private bumpSlice(slices: (keyof SliceVersions) | (keyof SliceVersions)[]) {
    const arr = Array.isArray(slices) ? slices : [slices];
    for (const s of arr) {
      this.sliceVersions[s] = (this.sliceVersions[s] || 0) + 1;
    }
  }

  private clearActiveSubscriptions() {
    for (const unsub of this.activeUnsubscribes) {
      try { unsub(); } catch {}
    }
    this.activeUnsubscribes = [];
    this.productBuckets = {};
    this.orderBuckets = {};
    this.subscribedScopeKey = '';
  }

  private async ensureInitialSeedDocsOnce() {
    try {
      if (typeof window !== 'undefined' && localStorage.getItem(STORAGE_KEYS.SEEDED_FLAG)) {
        return;
      }
      await ensureFirebaseAuth();
      const adminSnap = await getDoc(doc(db, 'users', 'user-admin')).catch(() => null);
      if (!adminSnap || !adminSnap.exists()) {
        const batch = writeBatch(db);
        for (const u of INITIAL_USERS) {
          batch.set(doc(db, 'users', u.userId), sanitizeForFirestore({
            ...u,
            normalizedPhone: normalizePhoneKey(u.phone),
            emailLower: u.email ? u.email.toLowerCase() : undefined,
          }), { merge: true });
        }
        for (const w of INITIAL_WAREHOUSES) {
          batch.set(doc(db, 'warehouses', w.id), sanitizeForFirestore({
            ...w,
            normalizedPhone: normalizePhoneKey(w.phone),
          }), { merge: true });
        }
        await batch.commit().catch(() => {});
      }
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEYS.SEEDED_FLAG, '1');
      }
    } catch {
      // Offline / permission fallback handled locally
    }
  }

  private recomputeProductsFromBuckets() {
    const merged = new Map<string, Product>();
    for (const bucketKey of Object.keys(this.productBuckets)) {
      for (const [pid, prod] of this.productBuckets[bucketKey].entries()) {
        if (prod.status === 'deleted' || this.deletedProductIds.has(pid)) continue;
        merged.set(pid, prod);
      }
    }
    const next = Array.from(merged.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const prevSig = this.products.map(p => `${p.productId}:${p.quantity}:${p.status}:${p.sellingPrice}`).join('|');
    const nextSig = next.map(p => `${p.productId}:${p.quantity}:${p.status}:${p.sellingPrice}`).join('|');
    if (prevSig !== nextSig) {
      this.products = next;
      this.bumpSlice('products');
      this.notifyDebounced();
    }
  }

  private recomputeOrdersFromBuckets() {
    const merged = new Map<string, Order>();
    for (const bucketKey of Object.keys(this.orderBuckets)) {
      for (const [oid, ord] of this.orderBuckets[bucketKey].entries()) {
        if ((ord as any)?.status === 'deleted' || this.deletedOrderIds.has(oid)) continue;
        merged.set(oid, ord);
      }
    }
    const next = Array.from(merged.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const prevSig = this.orders
      .map(o => `${o.orderId}:${o.status}:${o.integrationStatus || ''}:${o.deliveryMethod || ''}:${o.confirmedAt || ''}:${o.deliveredAt || ''}`)
      .join('|');
    const nextSig = next
      .map(o => `${o.orderId}:${o.status}:${o.integrationStatus || ''}:${o.deliveryMethod || ''}:${o.confirmedAt || ''}:${o.deliveredAt || ''}`)
      .join('|');
    if (prevSig !== nextSig) {
      this.orders = next;
      this.bumpSlice('orders');
      this.notifyDebounced();
    }
  }

  private upsertLocalUser(user: User) {
    const idx = this.users.findIndex(u => u.userId === user.userId);
    if (idx >= 0) {
      this.users[idx] = { ...this.users[idx], ...user };
    } else {
      this.users.push(user);
    }
    this.bumpSlice('users');
  }

  private upsertLocalPharmacy(pharm: Pharmacy) {
    if (MOCK_PHARMACY_IDS.has(pharm.pharmacyId) || this.deletedPharmacyIds.has(pharm.pharmacyId)) return;
    const idx = this.pharmacies.findIndex(p => p.pharmacyId === pharm.pharmacyId);
    if (idx >= 0) {
      this.pharmacies[idx] = { ...this.pharmacies[idx], ...pharm };
    } else {
      this.pharmacies.push(pharm);
    }
    this.bumpSlice('pharmacies');
  }

  private async refreshPublicPharmaciesOnce(force = false) {
    const now = Date.now();
    if (!force && now - this.lastPharmaciesFetchAt < 5 * 60 * 1000) return;
    this.lastPharmaciesFetchAt = now;
    try {
      const q = query(collection(db, 'pharmacies'), where('status', '==', 'active'), limit(200));
      const snap = await getDocs(q);
      let changed = false;
      for (const d of snap.docs) {
        const data = d.data() as Pharmacy;
        const pharmId = data?.pharmacyId || d.id;
        if (MOCK_PHARMACY_IDS.has(pharmId) || this.deletedPharmacyIds.has(pharmId)) continue;
        if (!data.pharmacyId) data.pharmacyId = pharmId;
        const existingIdx = this.pharmacies.findIndex(p => p.pharmacyId === pharmId);
        if (existingIdx === -1) {
          this.pharmacies.push(data);
          changed = true;
        } else if (
          this.pharmacies[existingIdx].status !== data.status ||
          this.pharmacies[existingIdx].phone !== data.phone ||
          this.pharmacies[existingIdx].address !== data.address
        ) {
          this.pharmacies[existingIdx] = { ...this.pharmacies[existingIdx], ...data };
          changed = true;
        }
      }
      if (changed) {
        this.bumpSlice('pharmacies');
        this.notifyDebounced();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'pharmacies', true);
    }
  }

  private subscribePharmaciesList(qRef: any) {
    const unsub = onSnapshot(qRef, (snapshot: any) => {
      const next: Pharmacy[] = [];
      const seen = new Set<string>();
      for (const d of snapshot.docs) {
        const data = d.data() as Pharmacy;
        const pharmId = data?.pharmacyId || d.id;
        const isMock = MOCK_PHARMACY_IDS.has(d.id) || MOCK_PHARMACY_IDS.has(pharmId);
        const isDeleted =
          (data as any)?.status === 'deleted' ||
          this.deletedPharmacyIds.has(d.id) ||
          this.deletedPharmacyIds.has(pharmId);
        if (isMock || isDeleted) continue;
        if (!data.pharmacyId) data.pharmacyId = pharmId;
        if (!seen.has(data.pharmacyId)) {
          seen.add(data.pharmacyId);
          next.push(data);
        }
      }
      next.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      const prevSig = this.pharmacies.map(p => `${p.pharmacyId}:${p.status}:${p.phone}:${p.address}`).join('|');
      const nextSig = next.map(p => `${p.pharmacyId}:${p.status}:${p.phone}:${p.address}`).join('|');
      if (prevSig !== nextSig) {
        this.pharmacies = next;
        this.bumpSlice('pharmacies');
        this.notifyDebounced();
      }
    }, (err: any) => handleFirestoreError(err, OperationType.LIST, 'pharmacies', true));
    this.activeUnsubscribes.push(unsub);
  }

  private subscribeProductsBucket(bucketKey: string, qRef: any) {
    const unsub = onSnapshot(qRef, (snapshot: any) => {
      const bucket = new Map<string, Product>();
      for (const d of snapshot.docs) {
        const data = d.data() as Product;
        const pid = data?.productId || d.id;
        if (!data.productId) data.productId = pid;
        if (data.status === 'deleted' || this.deletedProductIds.has(pid)) continue;
        bucket.set(pid, data);
      }
      this.productBuckets[bucketKey] = bucket;
      this.recomputeProductsFromBuckets();
    }, (err: any) => handleFirestoreError(err, OperationType.LIST, 'products', true));
    this.activeUnsubscribes.push(unsub);
  }

  private subscribeOrdersBucket(bucketKey: string, qRef: any) {
    const unsub = onSnapshot(qRef, (snapshot: any) => {
      const bucket = new Map<string, Order>();
      for (const d of snapshot.docs) {
        const data = d.data() as Order;
        const oid = data?.orderId || d.id;
        if (!data.orderId) data.orderId = oid;
        if ((data as any)?.status === 'deleted' || this.deletedOrderIds.has(oid)) continue;
        bucket.set(oid, data);
      }
      this.orderBuckets[bucketKey] = bucket;
      this.recomputeOrdersFromBuckets();
    }, (err: any) => handleFirestoreError(err, OperationType.LIST, 'orders', true));
    this.activeUnsubscribes.push(unsub);
  }

  private subscribeWarehousesList(qRef: any) {
    const unsub = onSnapshot(qRef, (snapshot: any) => {
      const remoteMap = new Map<string, Warehouse>();
      for (const w of INITIAL_WAREHOUSES) {
        remoteMap.set(w.id, w);
      }
      for (const d of snapshot.docs) {
        const data = d.data() as Warehouse;
        const id = data?.id || d.id;
        if (!data.id) data.id = id;
        if ((data as any)?.status === 'deleted') {
          remoteMap.delete(id);
          continue;
        }
        remoteMap.set(id, data);
      }
      const next = Array.from(remoteMap.values());
      const prevSig = this.warehouses.map(w => `${w.id}:${w.status}:${w.name}:${w.phone}`).join('|');
      const nextSig = next.map(w => `${w.id}:${w.status}:${w.name}:${w.phone}`).join('|');
      if (prevSig !== nextSig) {
        this.warehouses = next;
        this.bumpSlice('warehouses');
        this.notifyDebounced();
      }
    }, (err: any) => handleFirestoreError(err, OperationType.LIST, 'warehouses', true));
    this.activeUnsubscribes.push(unsub);
  }

  private subscribeWarehouseProductsList(qRef: any) {
    const unsub = onSnapshot(qRef, (snapshot: any) => {
      const mergedMap = new Map<string, WarehouseProduct>();
      for (const existing of this.warehouseProducts) {
        if (!this.deletedWarehouseProductIds.has(existing.id)) {
          mergedMap.set(existing.id, existing);
        }
      }
      for (const d of snapshot.docs) {
        const data = d.data() as WarehouseProduct;
        const pid = data?.id || d.id;
        if (!data.id) data.id = pid;
        if ((data as any)?.status === 'deleted' || this.deletedWarehouseProductIds.has(pid)) {
          mergedMap.delete(pid);
          continue;
        }
        mergedMap.set(pid, data);
      }
      const next = Array.from(mergedMap.values());
      const prevSig = this.warehouseProducts
        .map(p => `${p.id}:${p.quantity}:${p.netPrice}:${p.discount}:${p.status}:${p.lastUpdatedAt}`)
        .sort()
        .join('|');
      const nextSig = next
        .map(p => `${p.id}:${p.quantity}:${p.netPrice}:${p.discount}:${p.status}:${p.lastUpdatedAt}`)
        .sort()
        .join('|');
      if (prevSig !== nextSig) {
        this.warehouseProducts = next;
        this.bumpSlice('warehouses');
        this.notifyDebounced();
      }
    }, (err: any) => handleFirestoreError(err, OperationType.LIST, 'warehouseProducts', true));
    this.activeUnsubscribes.push(unsub);
  }

  private subscribeCosmeticsList(qRef: any) {
    const unsub = onSnapshot(qRef, (snapshot: any) => {
      const next: CosmeticProduct[] = [];
      const seen = new Set<string>();
      for (const d of snapshot.docs) {
        const data = d.data() as CosmeticProduct;
        const cid = data?.id || d.id;
        if (!data.id) data.id = cid;
        if (!seen.has(cid)) {
          seen.add(cid);
          next.push(data);
        }
      }
      const prevSig = this.cosmetics.map(c => `${c.id}:${c.quantity}:${c.netPrice}:${c.status}`).join('|');
      const nextSig = next.map(c => `${c.id}:${c.quantity}:${c.netPrice}:${c.status}`).join('|');
      if (prevSig !== nextSig) {
        this.cosmetics = next;
        this.bumpSlice('cosmetics');
        this.notifyDebounced();
      }
    }, (err: any) => handleFirestoreError(err, OperationType.LIST, 'cosmetics', true));
    this.activeUnsubscribes.push(unsub);
  }

  private syncSubscriptionsForCurrentUser() {
    const user = this.getCurrentUser();
    const scopeKey = !user
      ? 'guest'
      : user.role === 'admin'
      ? `admin:${user.userId}`
      : user.role === 'warehouse'
      ? `warehouse:${user.userId}:${user.warehouseId || ''}`
      : `pharmacy:${user.userId}:${user.pharmacyId || ''}`;

    if (this.subscribedScopeKey === scopeKey) {
      return;
    }

    this.clearActiveSubscriptions();
    this.subscribedScopeKey = scopeKey;

    if (!this.isFirebaseConnected) return;

    // Guest login landing screen needs zero live Firestore collection streams
    if (!user) {
      return;
    }

    if (user.role === 'admin') {
      this.subscribePharmaciesList(query(collection(db, 'pharmacies'), limit(300)));
      this.subscribeProductsBucket('admin_all', query(collection(db, 'products'), limit(300)));
      this.subscribeOrdersBucket('admin_all', query(collection(db, 'orders'), limit(300)));
      this.subscribeWarehousesList(query(collection(db, 'warehouses'), limit(100)));
      this.subscribeWarehouseProductsList(query(collection(db, 'warehouseProducts'), limit(400)));
      this.subscribeCosmeticsList(query(collection(db, 'cosmetics'), limit(120)));

      const unsubUsers = onSnapshot(query(collection(db, 'users'), limit(300)), (snapshot) => {
        const remoteMap = new Map<string, User>();
        for (const u of INITIAL_USERS) {
          remoteMap.set(u.userId, u);
        }
        for (const d of snapshot.docs) {
          const data = d.data() as User;
          const uid = data?.userId || d.id;
          if (!data.userId) data.userId = uid;
          if (uid === 'user-admin' && !data.password && INITIAL_USERS[0].password) {
            data.password = INITIAL_USERS[0].password;
          }
          remoteMap.set(uid, data);
        }
        const next = Array.from(remoteMap.values());
        const prevSig = this.users.map(u => `${u.userId}:${u.status}:${u.role}:${u.phone}`).join('|');
        const nextSig = next.map(u => `${u.userId}:${u.status}:${u.role}:${u.phone}`).join('|');
        if (prevSig !== nextSig) {
          this.users = next;
          this.bumpSlice('users');
          this.notifyDebounced();
        }
      }, (err) => handleFirestoreError(err, OperationType.LIST, 'users', true));
      this.activeUnsubscribes.push(unsubUsers);

      // Schedule periodic cleanup check shortly after admin opens dashboard
      setTimeout(() => {
        this.runPeriodicCleanupIfDue();
      }, 2500);
      return;
    }

    // Single-doc listener for active user profile (instant approval/status sync without reading all users)
    const unsubSelfUser = onSnapshot(doc(db, 'users', user.userId), (snap) => {
      if (snap.exists()) {
        const remoteUser = snap.data() as User;
        if (!remoteUser.userId) remoteUser.userId = snap.id;
        this.upsertLocalUser(remoteUser);
        this.notifyDebounced();
      }
    }, (err) => handleFirestoreError(err, OperationType.GET, `users/${user.userId}`, true));
    this.activeUnsubscribes.push(unsubSelfUser);

    if (user.role === 'pharmacy') {
      const pharmId = user.pharmacyId || '';
      if (pharmId) {
        const unsubSelfPharm = onSnapshot(doc(db, 'pharmacies', pharmId), (snap) => {
          if (snap.exists()) {
            const remotePharm = snap.data() as Pharmacy;
            if (!remotePharm.pharmacyId) remotePharm.pharmacyId = snap.id;
            this.upsertLocalPharmacy(remotePharm);
            this.notifyDebounced();
          }
        }, (err) => handleFirestoreError(err, OperationType.GET, `pharmacies/${pharmId}`, true));
        this.activeUnsubscribes.push(unsubSelfPharm);

        this.subscribeProductsBucket(
          'own_offers',
          query(collection(db, 'products'), where('sellerPharmacyId', '==', pharmId), limit(100))
        );
        this.subscribeOrdersBucket(
          'buyer_orders',
          query(collection(db, 'orders'), where('buyerPharmacyId', '==', pharmId), limit(100))
        );
        this.subscribeOrdersBucket(
          'seller_orders',
          query(collection(db, 'orders'), where('sellerPharmacyId', '==', pharmId), limit(100))
        );
      }

      // Public marketplace offers (available only, bounded)
      this.subscribeProductsBucket(
        'market_available',
        query(collection(db, 'products'), where('status', '==', 'available'), limit(150))
      );
      this.subscribeWarehousesList(query(collection(db, 'warehouses'), where('status', '==', 'active'), limit(50)));
      this.subscribeWarehouseProductsList(query(collection(db, 'warehouseProducts'), limit(400)));
      this.subscribeCosmeticsList(query(collection(db, 'cosmetics'), limit(100)));
      this.refreshPublicPharmaciesOnce(false);
    } else if (user.role === 'warehouse') {
      const whId = user.warehouseId || '';
      if (whId) {
        this.subscribeOrdersBucket(
          'wh_orders',
          query(collection(db, 'orders'), where('warehouseId', '==', whId), limit(150))
        );
        this.subscribeOrdersBucket(
          'wh_buyer_orders',
          query(collection(db, 'orders'), where('buyerPharmacyId', '==', whId), limit(100))
        );
      }
      this.subscribeWarehousesList(query(collection(db, 'warehouses'), limit(50)));
      this.subscribeWarehouseProductsList(query(collection(db, 'warehouseProducts'), limit(400)));
      this.subscribeProductsBucket(
        'market_available',
        query(collection(db, 'products'), where('status', '==', 'available'), limit(100))
      );
      this.subscribeCosmeticsList(query(collection(db, 'cosmetics'), limit(100)));
      this.refreshPublicPharmaciesOnce(false);
    }

    // Background periodic cleanup check (throttled to once every 6h locally, executes globally once per 24h)
    setTimeout(() => {
      this.runPeriodicCleanupIfDue();
    }, 6000);
  }

  private async initFirestoreSync() {
    if (typeof window === 'undefined') {
      this.isFirebaseConnected = false;
      return;
    }
    try {
      this.isFirebaseConnected = true;
      await ensureFirebaseAuth();
      await this.ensureInitialSeedDocsOnce();
      this.syncSubscriptionsForCurrentUser();
    } catch (e) {
      console.warn('Firestore initialization fallback to local state:', e);
      this.isFirebaseConnected = false;
    }
  }

  private init() {
    try {
      // Clear legacy storage keys with mock data
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.removeItem('souq_dawa_products_v8');
        localStorage.removeItem('souq_dawa_cosmetics_v8');
        localStorage.removeItem('souq_dawa_orders_v8');
        localStorage.removeItem('souq_dawa_pharmacies_v8');
      }

      const storedUsers = localStorage.getItem(STORAGE_KEYS.USERS);
      this.users = storedUsers ? JSON.parse(storedUsers) : [...INITIAL_USERS];
      
      // Ensure admin & warehouse users exist and backfill admin password digest if stale cache lacked it
      for (const initialUser of INITIAL_USERS) {
        const existing = this.users.find(u => u.userId === initialUser.userId);
        if (!existing) {
          this.users.push({ ...initialUser });
        } else if (initialUser.userId === 'user-admin' && !existing.password && initialUser.password) {
          existing.password = initialUser.password;
        }
      }

      const storedPharmacies = localStorage.getItem(STORAGE_KEYS.PHARMACIES);
      this.pharmacies = storedPharmacies ? JSON.parse(storedPharmacies) : [];

      const storedWarehouses = localStorage.getItem(STORAGE_KEYS.WAREHOUSES);
      this.warehouses = storedWarehouses ? JSON.parse(storedWarehouses) : [...INITIAL_WAREHOUSES];

      const storedWarehouseProducts = localStorage.getItem(STORAGE_KEYS.WAREHOUSE_PRODUCTS);
      this.warehouseProducts = storedWarehouseProducts ? JSON.parse(storedWarehouseProducts) : [];

      const storedProducts = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
      this.products = storedProducts ? JSON.parse(storedProducts) : [];

      const storedCosmetics = localStorage.getItem(STORAGE_KEYS.COSMETICS);
      this.cosmetics = storedCosmetics ? JSON.parse(storedCosmetics) : [];

      const storedCarts = localStorage.getItem(STORAGE_KEYS.CARTS);
      this.carts = storedCarts ? JSON.parse(storedCarts) : {};

      const storedOrders = localStorage.getItem(STORAGE_KEYS.ORDERS);
      this.orders = storedOrders ? JSON.parse(storedOrders) : [];

      const storedOrderGroups = localStorage.getItem(STORAGE_KEYS.ORDER_GROUPS);
      this.orderGroups = storedOrderGroups ? JSON.parse(storedOrderGroups) : [];

      const storedCleanup = localStorage.getItem(STORAGE_KEYS.CLEANUP_META);
      if (storedCleanup) {
        try {
          this.lastCleanupSummary = JSON.parse(storedCleanup);
        } catch {}
      }

      // Strict per-tab session isolation: prefer sessionStorage tab binding first
      let resolvedUserId = '';
      try {
        resolvedUserId = window.sessionStorage?.getItem(STORAGE_KEYS.TAB_USER_ID) || '';
      } catch {}
      if (!resolvedUserId) {
        resolvedUserId = localStorage.getItem(STORAGE_KEYS.CURRENT_USER_ID) || '';
      }

      if (resolvedUserId && this.users.some(u => u.userId === resolvedUserId)) {
        this.currentUserId = resolvedUserId;
        try {
          window.sessionStorage?.setItem(STORAGE_KEYS.TAB_USER_ID, resolvedUserId);
        } catch {}
      } else {
        this.currentUserId = '';
      }

      // Initial populate of warehouse products from Orga gateway adapter
      this.refreshWarehouseProductsFromOrga();
      this.persistAll();
    } catch (e) {
      console.warn('LocalStorage unavailable, initializing default in-memory state', e);
      this.users = [...INITIAL_USERS];
      this.pharmacies = [...INITIAL_PHARMACIES];
      this.warehouses = [...INITIAL_WAREHOUSES];
      this.products = [...INITIAL_PRODUCTS];
      this.carts = {};
      this.orders = [...INITIAL_ORDERS];
      this.orderGroups = [];
      this.refreshWarehouseProductsFromOrga();
    }
  }

  public async refreshWarehouseProductsFromOrga() {
    try {
      const mergedMap = new Map<string, WarehouseProduct>();
      for (const existing of this.warehouseProducts) {
        if (!this.deletedWarehouseProductIds.has(existing.id)) {
          mergedMap.set(existing.id, existing);
        }
      }
      const adapter = orgaGateway.getMockAdapter();
      let addedFromOrga = false;
      for (const wh of this.warehouses) {
        if (wh.status === 'active') {
          const list = await adapter.fetchInventory(wh.id);
          for (const item of list) {
            if (!mergedMap.has(item.id) && !this.deletedWarehouseProductIds.has(item.id)) {
              mergedMap.set(item.id, item);
              addedFromOrga = true;
            }
          }
        }
      }
      if (addedFromOrga || this.warehouseProducts.length === 0) {
        this.warehouseProducts = Array.from(mergedMap.values());
        this.bumpSlice('warehouses');
        this.notifyDebounced();
      }
    } catch (err) {
      console.warn('Error refreshing warehouse inventory from Orga:', err);
    }
  }

  private persistAll() {
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
      return;
    }
    try {
      if (this.currentUserId) {
        localStorage.setItem(STORAGE_KEYS.CURRENT_USER_ID, this.currentUserId);
        try {
          window.sessionStorage?.setItem(STORAGE_KEYS.TAB_USER_ID, this.currentUserId);
        } catch {}
      } else {
        localStorage.removeItem(STORAGE_KEYS.CURRENT_USER_ID);
        try {
          window.sessionStorage?.removeItem(STORAGE_KEYS.TAB_USER_ID);
        } catch {}
      }

      // Merge ONLY current user's cart into stored carts map so concurrent tabs/accounts never overwrite each other
      try {
        const storedCartsRaw = localStorage.getItem(STORAGE_KEYS.CARTS);
        const mergedCarts: Record<string, CartItem[]> = storedCartsRaw ? JSON.parse(storedCartsRaw) : {};
        delete mergedCarts[''];
        if (this.currentUserId) {
          mergedCarts[this.currentUserId] = this.carts[this.currentUserId] || [];
        }
        localStorage.setItem(STORAGE_KEYS.CARTS, JSON.stringify(mergedCarts));
      } catch {
        localStorage.setItem(STORAGE_KEYS.CARTS, JSON.stringify(this.carts));
      }

      const saveDeferred = () => {
        try {
          const currentUser = this.getCurrentUser();
          const isAdmin = currentUser?.role === 'admin';
          // Cap persisted slices to prevent QuotaExceededError or UI freeze on slow devices
          localStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(this.orders.slice(0, 150)));
          localStorage.setItem(STORAGE_KEYS.ORDER_GROUPS, JSON.stringify(this.orderGroups.slice(0, 80)));
          localStorage.setItem(STORAGE_KEYS.WAREHOUSES, JSON.stringify(this.warehouses.slice(0, 80)));
          localStorage.setItem(STORAGE_KEYS.WAREHOUSE_PRODUCTS, JSON.stringify(this.warehouseProducts.slice(0, 600)));
          localStorage.setItem(STORAGE_KEYS.COSMETICS, JSON.stringify(this.cosmetics.slice(0, 120)));
          localStorage.setItem(STORAGE_KEYS.PHARMACIES, JSON.stringify(this.pharmacies.slice(0, 200)));
          localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(this.products.slice(0, 200)));

          if (isAdmin) {
            localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(this.users.slice(0, 250)));
          } else {
            // Non-admin only caches essential auth users (initial accounts + active current user)
            const essentialUsers = [
              ...INITIAL_USERS,
              ...(currentUser && !INITIAL_USERS.some(iu => iu.userId === currentUser.userId) ? [currentUser] : []),
            ];
            localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(essentialUsers));
          }
        } catch {}
      };

      if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
        (window as any).requestIdleCallback(saveDeferred, { timeout: 1500 });
      } else {
        setTimeout(saveDeferred, 0);
      }
    } catch (e) {
      console.warn('Could not persist to localStorage', e);
    }
  }

  private schedulePersist() {
    if (this.persistTimeout) return;
    this.persistTimeout = setTimeout(() => {
      this.persistTimeout = null;
      this.persistAll();
    }, 900);
  }

  private notifyDebounced() {
    if (this.notifyTimeout) return;
    this.notifyTimeout = setTimeout(() => {
      this.notifyTimeout = null;
      this.notify();
    }, 90);
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.schedulePersist();
    for (const listener of this.listeners) {
      try {
        listener();
      } catch (e) {
        console.error('Store listener execution error:', e);
      }
    }
  }

  private async persistToCloud(collectionName: string, docId: string, data: any, merge = false) {
    if (!this.isFirebaseConnected) return;
    try {
      await ensureFirebaseAuth();
      await setDoc(doc(db, collectionName, docId), sanitizeForFirestore(data), merge ? { merge: true } : {});
    } catch (e) {
      handleFirestoreError(e, OperationType.WRITE, `${collectionName}/${docId}`, true);
    }
  }

  // --- Auth & Users ---
  public getCurrentUser(): User | undefined {
    return this.users.find(u => u.userId === this.currentUserId);
  }

  public getCurrentPharmacy(): Pharmacy | undefined {
    const user = this.getCurrentUser();
    if (!user) return undefined;
    if (user.role === 'admin') {
      return {
        pharmacyId: 'platform-admin',
        name: 'المقر الإداري لسوق الأدوية',
        ownerName: user.name,
        phone: user.phone,
        governorate: user.governorate || 'القاهرة',
        area: user.area || 'الإدارة العامة',
        address: user.address || 'المقر الإداري الرئيسي',
        status: 'active',
        createdAt: user.createdAt,
      };
    }
    if (user.role === 'warehouse') {
      const wh = this.getWarehouseById(user.warehouseId || '');
      return {
        pharmacyId: user.warehouseId || 'wh-portal',
        name: wh?.name || user.name,
        ownerName: user.name,
        phone: user.phone,
        governorate: user.governorate || 'القاهرة',
        area: user.area || 'مستودع أدوية',
        address: user.address || 'مقر المستودع',
        status: 'active',
        createdAt: user.createdAt,
      };
    }
    return this.pharmacies.find(p => p.pharmacyId === user.pharmacyId);
  }

  public getCurrentWarehouse(): Warehouse | undefined {
    const user = this.getCurrentUser();
    if (!user || user.role !== 'warehouse') return undefined;
    return this.warehouses.find(w => w.id === user.warehouseId);
  }

  public getAllUsers(): User[] {
    return [...this.users];
  }

  public setCurrentUser(userId: string): boolean {
    const exists = this.users.some(u => u.userId === userId);
    if (exists) {
      this.currentUserId = userId;
      this.bumpSlice(['users', 'cart']);
      this.syncSubscriptionsForCurrentUser();
      this.persistAll();
      this.notify();
      return true;
    }
    return false;
  }

  private setActiveSessionUser(user: User) {
    this.upsertLocalUser(user);
    this.currentUserId = user.userId;

    // Load this user's own cart cleanly without touching other users' carts
    try {
      const storedCartsRaw = localStorage.getItem(STORAGE_KEYS.CARTS);
      const storedCarts = storedCartsRaw ? JSON.parse(storedCartsRaw) : {};
      if (Array.isArray(storedCarts[user.userId])) {
        this.carts[user.userId] = storedCarts[user.userId];
      } else if (!Array.isArray(this.carts[user.userId])) {
        this.carts[user.userId] = [];
      }
    } catch {
      if (!Array.isArray(this.carts[user.userId])) {
        this.carts[user.userId] = [];
      }
    }

    this.bumpSlice(['users', 'cart', 'orders', 'products', 'pharmacies']);
    this.persistAll();
    this.syncSubscriptionsForCurrentUser();
    this.notify();
  }

  private async findCloudUserByNormalizedPhone(cleanPhone: string): Promise<User | null> {
    if (!this.isFirebaseConnected || !cleanPhone || cleanPhone.length < 7) return null;
    try {
      await ensureFirebaseAuth();
      // 1. Indexed query on users.normalizedPhone
      const qNorm = query(collection(db, 'users'), where('normalizedPhone', '==', cleanPhone), limit(5));
      const snapNorm = await getDocs(qNorm);
      for (const d of snapNorm.docs) {
        const u = d.data() as User;
        if (!u.userId) u.userId = d.id;
        if (u.role !== 'admin') {
          this.upsertLocalUser(u);
          return u;
        }
      }

      // 2. Fallback on users.phone variants for legacy docs created before normalizedPhone existed
      const candidates = Array.from(new Set([`0${cleanPhone}`, cleanPhone, `+20${cleanPhone}`, `20${cleanPhone}`]));
      for (const phoneVariant of candidates) {
        const qLegacy = query(collection(db, 'users'), where('phone', '==', phoneVariant), limit(5));
        const snapLegacy = await getDocs(qLegacy);
        for (const d of snapLegacy.docs) {
          const u = d.data() as User;
          if (!u.userId) u.userId = d.id;
          if (u.role !== 'admin') {
            this.upsertLocalUser(u);
            return u;
          }
        }
      }

      // 3. Look up by registered phone in pharmacies collection and resolve linked user by pharmacyId
      const resolveUserFromPharmacy = async (pharm: Pharmacy): Promise<User | null> => {
        this.upsertLocalPharmacy(pharm);
        const localLinked = this.users.find(u => u.pharmacyId === pharm.pharmacyId && u.role !== 'admin');
        if (localLinked) return localLinked;

        const qByPharmId = query(collection(db, 'users'), where('pharmacyId', '==', pharm.pharmacyId), limit(5));
        const snapByPharmId = await getDocs(qByPharmId);
        for (const ud of snapByPharmId.docs) {
          const u = ud.data() as User;
          if (!u.userId) u.userId = ud.id;
          if (u.role !== 'admin') {
            if (!u.phone && pharm.phone) u.phone = pharm.phone;
            if (!u.normalizedPhone) u.normalizedPhone = cleanPhone;
            this.upsertLocalUser(u);
            return u;
          }
        }
        return null;
      };

      const qPharmNorm = query(collection(db, 'pharmacies'), where('normalizedPhone', '==', cleanPhone), limit(5));
      const snapPharmNorm = await getDocs(qPharmNorm);
      for (const d of snapPharmNorm.docs) {
        const pharm = d.data() as Pharmacy;
        if (!pharm.pharmacyId) pharm.pharmacyId = d.id;
        const linked = await resolveUserFromPharmacy(pharm);
        if (linked) return linked;
      }

      for (const phoneVariant of candidates) {
        const qPharmLegacy = query(collection(db, 'pharmacies'), where('phone', '==', phoneVariant), limit(5));
        const snapPharmLegacy = await getDocs(qPharmLegacy);
        for (const d of snapPharmLegacy.docs) {
          const pharm = d.data() as Pharmacy;
          if (!pharm.pharmacyId) pharm.pharmacyId = d.id;
          const linked = await resolveUserFromPharmacy(pharm);
          if (linked) return linked;
        }
      }

      // 4. Bounded fallback scan for legacy docs with spaces/dashes/Arabic digits (e.g. "010 1234 5678")
      const scanUsersSnap = await getDocs(query(collection(db, 'users'), limit(150)));
      for (const d of scanUsersSnap.docs) {
        const u = d.data() as User;
        if (!u.userId) u.userId = d.id;
        if (u.role !== 'admin' && normalizePhoneKey(u.phone || '') === cleanPhone) {
          this.upsertLocalUser(u);
          return u;
        }
      }

      const scanPharmsSnap = await getDocs(query(collection(db, 'pharmacies'), limit(150)));
      for (const d of scanPharmsSnap.docs) {
        const pharm = d.data() as Pharmacy;
        if (!pharm.pharmacyId) pharm.pharmacyId = d.id;
        if (normalizePhoneKey(pharm.phone || '') === cleanPhone) {
          const linked = await resolveUserFromPharmacy(pharm);
          if (linked) return linked;
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'users', true);
    }
    return null;
  }

  private async findCloudUserByEmailOrUid(uid: string, emailLower: string): Promise<User | null> {
    if (!this.isFirebaseConnected) return null;
    try {
      await ensureFirebaseAuth();
      if (uid) {
        const docSnap = await getDoc(doc(db, 'users', uid)).catch(() => null);
        if (docSnap && docSnap.exists()) {
          const u = docSnap.data() as User;
          if (!u.userId) u.userId = docSnap.id;
          this.upsertLocalUser(u);
          return u;
        }
      }
      if (emailLower) {
        const qEmailLower = query(collection(db, 'users'), where('emailLower', '==', emailLower), limit(3));
        const snap1 = await getDocs(qEmailLower);
        if (!snap1.empty) {
          const d = snap1.docs[0];
          const u = d.data() as User;
          if (!u.userId) u.userId = d.id;
          this.upsertLocalUser(u);
          return u;
        }
        const qEmailLegacy = query(collection(db, 'users'), where('email', '==', emailLower), limit(3));
        const snap2 = await getDocs(qEmailLegacy);
        if (!snap2.empty) {
          const d = snap2.docs[0];
          const u = d.data() as User;
          if (!u.userId) u.userId = d.id;
          this.upsertLocalUser(u);
          return u;
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'users', true);
    }
    return null;
  }

  private async fetchCloudPharmacyById(pharmacyId: string): Promise<Pharmacy | null> {
    if (!this.isFirebaseConnected || !pharmacyId) return null;
    try {
      const snap = await getDoc(doc(db, 'pharmacies', pharmacyId));
      if (snap.exists()) {
        const pharm = snap.data() as Pharmacy;
        if (!pharm.pharmacyId) pharm.pharmacyId = snap.id;
        this.upsertLocalPharmacy(pharm);
        return pharm;
      }
    } catch {}
    return null;
  }

  public async registerPharmacy(data: {
    pharmacyName: string;
    ownerName: string;
    phone: string;
    governorate: string;
    area: string;
    address: string;
    latitude?: number;
    longitude?: number;
    licenseNumber?: string;
    commercialRegister?: string;
    password?: string;
  }): Promise<{ success: boolean; error?: string; user?: User; pharmacy?: Pharmacy }> {
    const trimmedPhone = normalizeArabicDigits(data.phone.trim());
    const cleanPhone = normalizePhoneKey(trimmedPhone);
    if (!trimmedPhone || !data.pharmacyName.trim()) {
      return { success: false, error: 'يرجى إدخال اسم الصيدلية ورقم الهاتف' };
    }
    if (cleanPhone.length < 9 || cleanPhone === RESERVED_ADMIN_PHONE_KEY) {
      return { success: false, error: 'يرجى إدخال رقم هاتف موبايل صحيح غير محجوز.' };
    }

    const existingLocal = this.users.find(u => normalizePhoneKey(u.phone || '') === cleanPhone)
      || this.pharmacies.find(p => normalizePhoneKey(p.phone || '') === cleanPhone);
    if (existingLocal) {
      return { success: false, error: 'رقم الهاتف مسجل بالفعل مسبقاً' };
    }

    const existingCloud = await this.findCloudUserByNormalizedPhone(cleanPhone);
    if (existingCloud) {
      return { success: false, error: 'رقم الهاتف مسجل بالفعل مسبقاً' };
    }

    const pharmacyId = generateUniqueId('pharm');
    const userId = generateUniqueId('user');
    const now = new Date().toISOString();

    const newPharmacy: Pharmacy = {
      pharmacyId,
      name: data.pharmacyName.trim(),
      ownerName: data.ownerName.trim(),
      phone: trimmedPhone,
      normalizedPhone: cleanPhone,
      governorate: data.governorate.trim() || 'القاهرة',
      area: data.area.trim() || 'المنطقة الرئيسية',
      address: data.address.trim(),
      latitude: data.latitude,
      longitude: data.longitude,
      licenseNumber: data.licenseNumber?.trim() || undefined,
      commercialRegister: data.commercialRegister?.trim() || undefined,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };

    const newUser: User = {
      userId,
      name: data.ownerName.trim(),
      phone: trimmedPhone,
      normalizedPhone: cleanPhone,
      password: data.password ? hashSecret(normalizeArabicDigits(data.password.trim())) : '',
      role: 'pharmacy',
      pharmacyId,
      governorate: newPharmacy.governorate,
      area: newPharmacy.area,
      address: newPharmacy.address,
      latitude: data.latitude,
      longitude: data.longitude,
      licenseNumber: data.licenseNumber?.trim() || undefined,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };

    this.pharmacies.push(newPharmacy);
    this.users.push(newUser);
    this.bumpSlice(['pharmacies', 'users']);
    await Promise.all([
      this.persistToCloud('pharmacies', pharmacyId, newPharmacy),
      this.persistToCloud('users', userId, newUser),
    ]);
    this.notify();

    return { success: true, user: newUser, pharmacy: newPharmacy };
  }

  public async registerWarehouse(data: {
    name: string;
    managerName: string;
    phone: string;
    governorate: string;
    area: string;
    address: string;
    deliveryCoverage?: string;
    minOrderValue?: number;
    commercialRegister?: string;
    password?: string;
  }): Promise<{ success: boolean; error?: string; user?: User; warehouse?: Warehouse }> {
    const trimmedPhone = normalizeArabicDigits(data.phone.trim());
    const cleanPhone = normalizePhoneKey(trimmedPhone);
    if (!trimmedPhone || !data.name.trim()) {
      return { success: false, error: 'يرجى إدخال اسم المستودع ورقم الهاتف' };
    }
    if (cleanPhone.length < 9 || cleanPhone === RESERVED_ADMIN_PHONE_KEY) {
      return { success: false, error: 'يرجى إدخال رقم هاتف صحيح غير محجوز.' };
    }

    const existingLocal = this.users.find(u => normalizePhoneKey(u.phone || '') === cleanPhone);
    if (existingLocal) {
      return { success: false, error: 'رقم الهاتف مسجل بالفعل مسبقاً' };
    }

    const existingCloud = await this.findCloudUserByNormalizedPhone(cleanPhone);
    if (existingCloud) {
      return { success: false, error: 'رقم الهاتف مسجل بالفعل مسبقاً' };
    }

    const warehouseId = generateUniqueId('wh');
    const userId = generateUniqueId('user-wh');
    const now = new Date().toISOString();

    const newWarehouse: Warehouse = {
      id: warehouseId,
      name: data.name.trim(),
      phone: trimmedPhone,
      normalizedPhone: cleanPhone,
      address: data.address.trim(),
      governorate: data.governorate.trim() || 'القاهرة',
      area: data.area.trim() || 'المنطقة الصناعية',
      status: 'pending',
      integrationType: 'manual',
      deliveryCoverage: data.deliveryCoverage?.trim() || 'القاهرة الكبرى والمحافظات المجاورة',
      minOrderValue: data.minOrderValue || 500,
      rating: 4.8,
      createdAt: now,
      updatedAt: now,
    };

    const newUser: User = {
      userId,
      name: data.managerName.trim() || data.name.trim(),
      phone: trimmedPhone,
      normalizedPhone: cleanPhone,
      password: data.password ? hashSecret(normalizeArabicDigits(data.password.trim())) : '',
      role: 'warehouse',
      warehouseId,
      governorate: newWarehouse.governorate,
      area: newWarehouse.area,
      address: newWarehouse.address,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };

    this.warehouses.push(newWarehouse);
    this.users.push(newUser);
    this.bumpSlice(['warehouses', 'users']);
    await Promise.all([
      this.persistToCloud('warehouses', warehouseId, newWarehouse),
      this.persistToCloud('users', userId, newUser),
    ]);
    this.notify();

    return { success: true, user: newUser, warehouse: newWarehouse };
  }

  public async login(identifier: string, passwordInput: string): Promise<{ success: boolean; error?: string; user?: User }> {
    const rawId = identifier.trim();
    const normId = normalizeArabicText(rawId);
    const normPass = normalizeArabicDigits(passwordInput.trim());

    if (Date.now() < this.failedAuthAttempts.lockedUntil) {
      const waitSec = Math.ceil((this.failedAuthAttempts.lockedUntil - Date.now()) / 1000);
      return { success: false, error: `تم إيقاف محاولات الدخول مؤقتاً بسبب كثرة الأخطاء. انتظر ${waitSec} ثانية.` };
    }

    if (!rawId) {
      return { success: false, error: 'يرجى إدخال رقم الهاتف أو اسم المستخدم.' };
    }
    if (!passwordInput.trim()) {
      return { success: false, error: 'يرجى إدخال كلمة المرور.' };
    }

    if (typeof window !== 'undefined' && this.isFirebaseConnected) {
      await ensureFirebaseAuth().catch(() => null);
    }

    const cleanEnteredPhone = normalizePhoneKey(rawId);

    // 1. Check Admin login
    const isAdminAttempt = (
      normId === 'احمد' || 
      normId === 'ahmed' || 
      normId === 'admin' || 
      normId === 'مدير' || 
      normId === 'المدير' || 
      rawId.toLowerCase() === 'admin' ||
      rawId.toLowerCase() === 'ahmedbokybokbok@gmail.com' ||
      cleanEnteredPhone === RESERVED_ADMIN_PHONE_KEY
    );

    let user: User | undefined;

    if (isAdminAttempt) {
      // Reconcile admin record from Firestore if online so updated admin password hash takes precedence
      if (this.isFirebaseConnected) {
        try {
          const freshAdminSnap = await getDoc(doc(db, 'users', 'user-admin')).catch(() => null);
          if (freshAdminSnap && freshAdminSnap.exists()) {
            const remoteAdmin = freshAdminSnap.data() as User;
            if (!remoteAdmin.userId) remoteAdmin.userId = 'user-admin';
            if (!remoteAdmin.password && INITIAL_USERS[0].password) {
              remoteAdmin.password = INITIAL_USERS[0].password;
            }
            this.upsertLocalUser(remoteAdmin);
          }
        } catch {}
      }

      user = this.users.find(u => u.userId === 'user-admin' || u.role === 'admin');
      if (!user) {
        user = { ...INITIAL_USERS[0] };
        this.users.unshift(user);
      } else if (!user.password && INITIAL_USERS[0].password) {
        user.password = INITIAL_USERS[0].password;
      }
      const expectedAdminPass = user.password ? normalizeArabicDigits(user.password) : '';
      if (!expectedAdminPass) {
        return {
          success: false,
          error: 'لم يتم تعيين كلمة مرور صالحة لحساب الإدارة.'
        };
      }
      if (!verifySecret(normPass, expectedAdminPass)) {
        this.failedAuthAttempts.count += 1;
        if (this.failedAuthAttempts.count >= 6) {
          this.failedAuthAttempts.lockedUntil = Date.now() + 60_000;
        }
        this.recordOperationalEvent('auth', 'warning', 'محاولة دخول إدارية فاشلة بكلمة مرور غير صحيحة', 'ADMIN_AUTH_FAILED');
        return { success: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' };
      }

      // Upgrade legacy plaintext admin password to salted SHA-256 hash automatically
      if (!isHashedSecret(user.password)) {
        user.password = hashSecret(normPass);
        this.persistToCloud('users', user.userId, user, true);
      }
    } else {
      // 2. Check Warehouse login (by normalized phone or warehouse name)
      user = this.users.find(u => {
        if (u.role === 'warehouse') {
          const uPhone = normalizePhoneKey(u.phone || '');
          if (cleanEnteredPhone.length >= 7 && uPhone === cleanEnteredPhone) return true;
          const wh = this.getWarehouseById(u.warehouseId || '');
          if (wh) {
            if (cleanEnteredPhone.length >= 7 && normalizePhoneKey(wh.phone || '') === cleanEnteredPhone) return true;
            if (normalizeArabicText(wh.name).includes(normId)) return true;
          }
          if (normalizeArabicText(u.name).includes(normId)) return true;
        }
        return false;
      });

      // 3. Check Pharmacy user login locally by canonical phone (checking both User.phone and Pharmacy.phone)
      if (!user && cleanEnteredPhone.length >= 7) {
        user = this.users.find(u => {
          if (u.role === 'admin' || u.role === 'warehouse') return false;
          const uCleanPhone = normalizePhoneKey(u.phone || '');
          if (uCleanPhone && cleanEnteredPhone === uCleanPhone) return true;
          if (u.pharmacyId) {
            const linkedPharm = this.pharmacies.find(p => p.pharmacyId === u.pharmacyId);
            if (linkedPharm && normalizePhoneKey(linkedPharm.phone || '') === cleanEnteredPhone) return true;
          }
          return false;
        });
      }

      // 4. Query Firestore dynamically across users and pharmacies if not in local cache
      if (!user && cleanEnteredPhone.length >= 7) {
        const cloudUser = await this.findCloudUserByNormalizedPhone(cleanEnteredPhone);
        if (cloudUser) user = cloudUser;
      }

      // 5. Name-based fallback only for non-numeric identifiers
      if (!user && cleanEnteredPhone.length < 7) {
        const candidateUsers = this.users.filter(u => {
          if (u.role === 'admin') return false;
          const uName = normalizeArabicText(u.name || '');
          const linkedPharm = this.pharmacies.find(p => p.pharmacyId === u.pharmacyId);
          const pharmName = linkedPharm ? normalizeArabicText(linkedPharm.name || '') : '';
          return pharmName.includes(normId) || uName.includes(normId);
        });
        if (candidateUsers.length === 1) {
          user = candidateUsers[0];
        }
      }

      if (!user) {
        this.failedAuthAttempts.count += 1;
        if (this.failedAuthAttempts.count >= 8) {
          this.failedAuthAttempts.lockedUntil = Date.now() + 60_000;
        }
        return { 
          success: false, 
          error: 'رقم الهاتف أو بيانات الحساب غير مسجلة.' 
        };
      }

      const expectedPass = user.password ? normalizeArabicDigits(user.password) : '';
      if (!expectedPass) {
        return {
          success: false,
          error: 'هذا الحساب مسجل بالنظام لكن لم يتم تعيين كلمة مرور له بعد. يرجى الطلب من إدارة المنصة تعيين كلمة مرور للحساب.'
        };
      }
      if (!verifySecret(normPass, expectedPass)) {
        this.failedAuthAttempts.count += 1;
        if (this.failedAuthAttempts.count >= 8) {
          this.failedAuthAttempts.lockedUntil = Date.now() + 60_000;
        }
        this.recordOperationalEvent('auth', 'warning', 'محاولة دخول بكلمة مرور خاطئة', 'AUTH_WRONG_PASSWORD');
        return { success: false, error: 'كلمة المرور غير صحيحة.' };
      }

      // Upgrade legacy plaintext user password to salted SHA-256 hash automatically
      if (!isHashedSecret(user.password)) {
        user.password = hashSecret(normPass);
        this.persistToCloud('users', user.userId, user);
      }
    }

    // Reconcile latest status from Firestore so status changes (active/disabled/rejected) are strictly respected
    if (user.role !== 'admin' && this.isFirebaseConnected) {
      try {
        const freshSnap = await getDoc(doc(db, 'users', user.userId));
        if (freshSnap.exists()) {
          const freshUser = freshSnap.data() as User;
          if (!freshUser.userId) freshUser.userId = freshSnap.id;
          user = freshUser;
          this.upsertLocalUser(user);
        }
        if (user.pharmacyId) {
          await this.fetchCloudPharmacyById(user.pharmacyId);
        }
      } catch {}
    }

    if (user.status === 'pending') {
      return { 
        success: false, 
        error: 'طلب تسجيل الحساب قيد المراجعة والاعتماد حالياً من قِبل إدارة المنصة.' 
      };
    }
    if (user.status === 'disabled' || user.status === 'rejected') {
      return { success: false, error: 'تم تعطيل أو رفض هذا الحساب من قِبل إدارة المنصة.' };
    }

    this.failedAuthAttempts = { count: 0, lockedUntil: 0 };
    this.setActiveSessionUser(user);
    return { success: true, user };
  }

  public logout(): void {
    this.currentUserId = '';
    this.clearActiveSubscriptions();
    this.bumpSlice(['users', 'cart']);
    this.persistAll();
    this.notify();

    // Sign out non-anonymous Google auth session cleanly so accounts never bleed between logins
    try {
      if (auth.currentUser && !auth.currentUser.isAnonymous) {
        signOut(auth).catch(() => {});
      }
    } catch {}
  }

  public async loginWithPhoneDirect(_phoneInput: string): Promise<{ success: boolean; error?: string; user?: User }> {
    return {
      success: false,
      error: 'تم إيقاف الدخول بدون كلمة مرور لحماية الحسابات. يرجى تسجيل الدخول باسم المستخدم أو رقم الهاتف مع كلمة المرور.'
    };
  }

  /**
   * تسجيل الدخول أو إنشاء حساب موثق عن طريق حساب Google الرسمي
   */
  public async loginWithGoogleAccount(googleUser: {
    uid: string;
    email?: string | null;
    displayName?: string | null;
    phoneNumber?: string | null;
  }): Promise<{ success: boolean; error?: string; user?: User }> {
    const email = (googleUser.email || '').trim().toLowerCase();
    const uid = googleUser.uid;

    // 1. هل المستخدم هو الأدمن؟
    if (email === 'ahmedbokybokbok@gmail.com') {
      if (this.isFirebaseConnected) {
        try {
          const freshAdminSnap = await getDoc(doc(db, 'users', 'user-admin')).catch(() => null);
          if (freshAdminSnap && freshAdminSnap.exists()) {
            const remoteAdmin = freshAdminSnap.data() as User;
            if (!remoteAdmin.userId) remoteAdmin.userId = 'user-admin';
            this.upsertLocalUser(remoteAdmin);
          }
        } catch {}
      }
      let adminUser = this.users.find(u => u.role === 'admin' || u.userId === 'user-admin');
      if (!adminUser) {
        adminUser = { ...INITIAL_USERS[0], email, emailLower: email };
        this.users.unshift(adminUser);
      } else {
        adminUser.email = email;
        adminUser.emailLower = email;
      }
      await this.persistToCloud('users', adminUser.userId, adminUser, true);
      this.failedAuthAttempts = { count: 0, lockedUntil: 0 };
      this.setActiveSessionUser(adminUser);
      return { success: true, user: adminUser };
    }

    // 2. هل يوجد حساب صيدلية أو مستخدم مسجل بنفس البريد أو الـ UID (محلياً أو في السحابة)؟
    let existingUser = this.users.find(u => 
      (email && u.email && u.email.toLowerCase() === email) ||
      u.userId === uid
    );

    if (!existingUser) {
      const cloudExisting = await this.findCloudUserByEmailOrUid(uid, email);
      if (cloudExisting) existingUser = cloudExisting;
    }

    if (existingUser) {
      if (existingUser.pharmacyId) {
        await this.fetchCloudPharmacyById(existingUser.pharmacyId);
      }
      if (existingUser.status === 'pending') {
        return { 
          success: false, 
          error: 'طلب تسجيل حسابك قيد المراجعة والاعتماد حالياً من إدارة المنصة.' 
        };
      }
      if (existingUser.status === 'disabled' || existingUser.status === 'rejected') {
        return { success: false, error: 'تم تعطيل أو رفض هذا الحساب من قِبل إدارة المنصة.' };
      }

      this.setActiveSessionUser(existingUser);
      return { success: true, user: existingUser };
    }

    // 3. أول مرة يدخل بجوجل: إنشاء صيدلية وحساب مستقل بدون رقم هاتف وهمي مشترك لمنع تداخل الحسابات
    const pharmacyId = generateUniqueId('pharm');
    const userId = uid || generateUniqueId('user-google');
    const now = new Date().toISOString();
    const rawName = googleUser.displayName || 'د. صيدلي';
    const cleanPharmName = rawName.includes('صيدلية') ? rawName : `صيدلية ${rawName}`;
    const realPhone = googleUser.phoneNumber ? normalizeArabicDigits(googleUser.phoneNumber.trim()) : '';
    const cleanPhone = realPhone ? normalizePhoneKey(realPhone) : '';

    const newPharmacy: Pharmacy = {
      pharmacyId,
      name: cleanPharmName,
      ownerName: rawName,
      phone: realPhone,
      normalizedPhone: cleanPhone || undefined,
      governorate: 'القاهرة',
      area: 'المنطقة الرئيسية',
      address: 'العنوان مسجل عبر حساب Google الموثق',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };

    const newUser: User = {
      userId,
      name: rawName,
      email: email || undefined,
      emailLower: email || undefined,
      phone: realPhone,
      normalizedPhone: cleanPhone || undefined,
      role: 'pharmacy',
      pharmacyId,
      governorate: newPharmacy.governorate,
      area: newPharmacy.area,
      address: newPharmacy.address,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };

    this.pharmacies.push(newPharmacy);
    this.users.push(newUser);
    this.bumpSlice('pharmacies');
    await Promise.all([
      this.persistToCloud('pharmacies', pharmacyId, newPharmacy),
      this.persistToCloud('users', userId, newUser),
    ]);
    this.setActiveSessionUser(newUser);

    return { success: true, user: newUser };
  }

  public async setAdminPassword(newPassword: string): Promise<{ success: boolean; error?: string }> {
    const actor = this.getCurrentUser();
    if (!actor || actor.role !== 'admin') {
      return { success: false, error: 'يتطلب تغيير كلمة مرور الإدارة صلاحية مدير المنصة.' };
    }
    const cleanPass = normalizeArabicDigits((newPassword || '').trim());
    if (cleanPass.length < 6) {
      return { success: false, error: 'يجب أن تتكون كلمة المرور من 6 أحرف أو أرقام على الأقل.' };
    }
    const hashed = hashSecret(cleanPass);
    const adminUser = this.users.find(u => u.userId === 'user-admin' || u.role === 'admin') || actor;
    adminUser.password = hashed;
    adminUser.updatedAt = new Date().toISOString();
    this.upsertLocalUser(adminUser);
    await this.persistToCloud('users', adminUser.userId, { password: hashed, updatedAt: adminUser.updatedAt }, true);
    this.persistAll();
    this.notify();
    return { success: true };
  }

  public async setPharmacyPassword(pharmacyId: string, newPassword: string): Promise<{ success: boolean; error?: string }> {
    const actor = this.getCurrentUser();
    if (!actor || actor.role !== 'admin') {
      return { success: false, error: 'يتطلب تعيين كلمة مرور الصيدلية صلاحية مدير المنصة.' };
    }
    const cleanPass = normalizeArabicDigits((newPassword || '').trim());
    if (cleanPass.length < 4) {
      return { success: false, error: 'يجب أن تتكون كلمة المرور من 4 أحرف أو أرقام على الأقل.' };
    }
    const pharmacy = this.pharmacies.find(p => p.pharmacyId === pharmacyId);
    if (!pharmacy) {
      return { success: false, error: 'الصيدلية غير موجودة.' };
    }

    const hashed = hashSecret(cleanPass);
    const now = new Date().toISOString();
    const pharmCleanPhone = normalizePhoneKey(pharmacy.phone || '');

    let pharmUser = this.users.find(u => u.pharmacyId === pharmacyId && u.role !== 'admin');
    if (!pharmUser && this.isFirebaseConnected) {
      try {
        await ensureFirebaseAuth();
        const qUsers = query(collection(db, 'users'), where('pharmacyId', '==', pharmacyId), limit(5));
        const snap = await getDocs(qUsers);
        for (const d of snap.docs) {
          const candidate = d.data() as User;
          if (!candidate.userId) candidate.userId = d.id;
          if (candidate.role !== 'admin') {
            pharmUser = candidate;
            break;
          }
        }
      } catch {}
    }

    if (!pharmUser) {
      pharmUser = {
        userId: generateUniqueId('user'),
        name: pharmacy.ownerName || pharmacy.name,
        phone: pharmacy.phone || '',
        normalizedPhone: pharmCleanPhone || undefined,
        password: hashed,
        role: 'pharmacy',
        pharmacyId: pharmacy.pharmacyId,
        governorate: pharmacy.governorate,
        area: pharmacy.area,
        address: pharmacy.address,
        status: pharmacy.status,
        createdAt: pharmacy.createdAt || now,
        updatedAt: now,
      };
    } else {
      pharmUser.password = hashed;
      if (!pharmUser.phone && pharmacy.phone) {
        pharmUser.phone = pharmacy.phone;
      }
      if (!pharmUser.normalizedPhone && (pharmUser.phone || pharmCleanPhone)) {
        pharmUser.normalizedPhone = normalizePhoneKey(pharmUser.phone || '') || pharmCleanPhone;
      }
      pharmUser.updatedAt = now;
    }

    if (pharmCleanPhone && !pharmacy.normalizedPhone) {
      pharmacy.normalizedPhone = pharmCleanPhone;
    }

    this.upsertLocalUser(pharmUser);
    await Promise.all([
      this.persistToCloud('users', pharmUser.userId, pharmUser, true),
      this.persistToCloud('pharmacies', pharmacy.pharmacyId, pharmacy, true),
    ]);
    this.persistAll();
    this.notify();
    return { success: true };
  }

  // --- Warehouses Management ---
  public getWarehouses(): Warehouse[] {
    return [...this.warehouses];
  }

  public getWarehouseById(id: string): Warehouse | undefined {
    return this.warehouses.find(w => w.id === id);
  }

  public toggleWarehouseStatus(id: string): boolean {
    if (this.getCurrentUser()?.role !== 'admin') return false;
    const wh = this.warehouses.find(w => w.id === id);
    if (!wh) return false;
    wh.status = wh.status === 'active' ? 'disabled' : 'active';
    this.bumpSlice('warehouses');
    this.persistToCloud('warehouses', id, wh);
    this.refreshWarehouseProductsFromOrga();
    this.notify();
    return true;
  }

  public approveWarehouse(warehouseId: string): boolean {
    if (this.getCurrentUser()?.role !== 'admin') return false;
    const wh = this.warehouses.find(w => w.id === warehouseId);
    if (!wh) return false;
    wh.status = 'active';
    this.users.forEach(u => {
      if (u.warehouseId === warehouseId) {
        u.status = 'active';
        this.persistToCloud('users', u.userId, u);
      }
    });
    this.bumpSlice(['warehouses', 'users']);
    this.persistToCloud('warehouses', warehouseId, wh);
    this.refreshWarehouseProductsFromOrga();
    this.notify();
    return true;
  }

  public rejectWarehouse(warehouseId: string, reason?: string): boolean {
    if (this.getCurrentUser()?.role !== 'admin') return false;
    const wh = this.warehouses.find(w => w.id === warehouseId);
    if (!wh) return false;
    wh.status = 'rejected';
    this.users.forEach(u => {
      if (u.warehouseId === warehouseId) {
        u.status = 'rejected';
        (u as any).rejectionReason = reason?.trim() || 'لم يتم استيفاء شروط ترخيص التوزيع';
        this.persistToCloud('users', u.userId, u);
      }
    });
    this.bumpSlice(['warehouses', 'users']);
    this.persistToCloud('warehouses', warehouseId, wh);
    this.notify();
    return true;
  }

  public deleteWarehouse(warehouseId: string): boolean {
    if (this.getCurrentUser()?.role !== 'admin') return false;
    const linkedUsers = this.users.filter(u => u.warehouseId === warehouseId);
    this.warehouses = this.warehouses.filter(w => w.id !== warehouseId);
    this.users = this.users.filter(u => u.warehouseId !== warehouseId);
    this.warehouseProducts = this.warehouseProducts.filter(p => p.warehouseId !== warehouseId);
    this.bumpSlice(['warehouses', 'users']);
    this.persistAll();
    this.notify();

    if (this.isFirebaseConnected) {
      (async () => {
        try {
          await ensureFirebaseAuth();
          await deleteDoc(doc(db, 'warehouses', warehouseId)).catch(() => {});
          for (const u of linkedUsers) {
            await deleteDoc(doc(db, 'users', u.userId)).catch(() => {});
          }
        } catch {}
      })();
    }
    return true;
  }

  public addWarehouse(data: {
    name: string;
    phone: string;
    address: string;
    governorate: string;
    area: string;
    managerName?: string;
    password?: string;
    deliveryCoverage?: string;
    minOrderValue?: number;
    status?: AccountStatus;
  }): { success: boolean; warehouse?: Warehouse; generatedPassword?: string; error?: string } {
    if (this.getCurrentUser()?.role !== 'admin') {
      return { success: false, error: 'يتطلب إضافة المستودعات صلاحية مدير المنصة.' };
    }
    const trimmedPhone = normalizeArabicDigits(data.phone.trim());
    const cleanPhone = normalizePhoneKey(trimmedPhone);
    if (!data.name.trim() || !trimmedPhone) {
      return { success: false, error: 'يرجى إدخال اسم المستودع ورقم الهاتف' };
    }

    const warehouseId = generateUniqueId('wh');
    const userId = generateUniqueId('user-wh');
    const now = new Date().toISOString();
    const rawPass = data.password?.trim()
      ? normalizeArabicDigits(data.password.trim())
      : generateStrongTempPassword(10);

    const newWarehouse: Warehouse = {
      id: warehouseId,
      name: data.name.trim(),
      phone: trimmedPhone,
      normalizedPhone: cleanPhone || undefined,
      address: data.address.trim() || 'المنطقة الصناعية',
      governorate: data.governorate.trim() || 'القاهرة',
      area: data.area.trim() || 'المركز اللوجستي',
      status: data.status || 'active',
      integrationType: 'manual',
      deliveryCoverage: data.deliveryCoverage?.trim() || 'القاهرة الكبرى والمحافظات المجاورة',
      minOrderValue: data.minOrderValue || 500,
      rating: 4.9,
      createdAt: now,
      updatedAt: now,
    };

    const newUser: User = {
      userId,
      name: data.managerName?.trim() || data.name.trim(),
      phone: trimmedPhone,
      normalizedPhone: cleanPhone || undefined,
      password: hashSecret(rawPass),
      role: 'warehouse',
      warehouseId,
      governorate: newWarehouse.governorate,
      area: newWarehouse.area,
      address: newWarehouse.address,
      status: newWarehouse.status,
      createdAt: now,
      updatedAt: now,
    };

    this.warehouses.unshift(newWarehouse);
    this.users.unshift(newUser);
    this.bumpSlice(['warehouses', 'users']);
    this.persistToCloud('warehouses', warehouseId, newWarehouse);
    this.persistToCloud('users', userId, newUser);
    this.persistAll();
    this.notify();

    return {
      success: true,
      warehouse: newWarehouse,
      generatedPassword: data.password?.trim() ? undefined : rawPass,
    };
  }

  public updateWarehouse(
    id: string, 
    updates: Partial<Warehouse> & { managerName?: string; password?: string }
  ): boolean {
    const actor = this.getCurrentUser();
    if (!actor || (actor.role !== 'admin' && !(actor.role === 'warehouse' && actor.warehouseId === id))) {
      return false;
    }
    const index = this.warehouses.findIndex(w => w.id === id);
    if (index === -1) return false;

    const { password: rawPasswordUpdate, status: statusUpdate, ...safeUpdates } = updates;
    const nextStatus = actor.role === 'admin' && statusUpdate ? statusUpdate : this.warehouses[index].status;

    this.warehouses[index] = {
      ...this.warehouses[index],
      ...safeUpdates,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    // Ensure plaintext passwords never leak onto public warehouse doc
    delete (this.warehouses[index] as any).password;
    this.persistToCloud('warehouses', id, this.warehouses[index]);

    const uIdx = this.users.findIndex(u => u.warehouseId === id);
    if (uIdx !== -1) {
      if (updates.name) this.users[uIdx].name = updates.name;
      if (updates.managerName) this.users[uIdx].name = updates.managerName;
      if (updates.phone) {
        this.users[uIdx].phone = updates.phone;
        this.users[uIdx].normalizedPhone = normalizePhoneKey(updates.phone);
      }
      if (rawPasswordUpdate && rawPasswordUpdate.trim()) {
        this.users[uIdx].password = hashSecret(normalizeArabicDigits(rawPasswordUpdate.trim()));
      }
      if (actor.role === 'admin' && statusUpdate) {
        this.users[uIdx].status = statusUpdate;
      }
      this.persistToCloud('users', this.users[uIdx].userId, this.users[uIdx]);
    }

    this.bumpSlice(['warehouses', 'users']);
    this.persistAll();
    this.notify();
    return true;
  }

  public async syncWarehouseFromOrga(warehouseId?: string): Promise<void> {
    await this.refreshWarehouseProductsFromOrga();
  }

  public getWarehouseProducts(warehouseId?: string): WarehouseProduct[] {
    if (warehouseId) {
      return this.warehouseProducts.filter(p => p.warehouseId === warehouseId);
    }
    return [...this.warehouseProducts];
  }

  public getWarehouseProductById(id: string): WarehouseProduct | undefined {
    return this.warehouseProducts.find(p => p.id === id);
  }

  public addWarehouseProduct(data: {
    warehouseId: string;
    productCode?: string;
    barcode?: string;
    name: string;
    companyName: string;
    unit?: string;
    quantity: number;
    sellingPrice: number;
    discount: number;
    bonus?: string;
    minOrder?: number;
    deliveryEstimate?: string;
  }): { success: boolean; product?: WarehouseProduct; error?: string } {
    const actor = this.getCurrentUser();
    if (!actor || (actor.role !== 'admin' && !(actor.role === 'warehouse' && actor.warehouseId === data.warehouseId))) {
      return { success: false, error: 'غير مصرح لك بإضافة أصناف لهذا المخزن' };
    }
    const wh = this.getWarehouseById(data.warehouseId);
    if (!wh) {
      return { success: false, error: 'المخزن غير موجود أو غير معرف' };
    }
    const cleanCode = (data.productCode || 'PRD-' + Date.now().toString(36).slice(-5)).trim().toUpperCase();
    const id = `${data.warehouseId}_${cleanCode}`;
    const netPrice = Math.max(0, Math.round((data.sellingPrice * (1 - (data.discount || 0) / 100)) * 100) / 100);

    const newProd: WarehouseProduct = {
      id,
      warehouseId: data.warehouseId,
      warehouseName: wh.name,
      productCode: cleanCode,
      barcode: data.barcode?.trim() || cleanCode,
      name: data.name.trim(),
      companyName: data.companyName.trim() || 'عام',
      unit: data.unit || 'علبة',
      quantity: Math.max(0, data.quantity),
      sellingPrice: data.sellingPrice,
      discount: data.discount,
      netPrice,
      bonus: data.bonus?.trim() || undefined,
      minOrder: data.minOrder || 1,
      deliveryEstimate: data.deliveryEstimate || 'خلال 24 ساعة',
      status: data.quantity > 0 ? 'available' : 'out_of_stock',
      lastUpdatedAt: new Date().toISOString()
    };

    this.deletedWarehouseProductIds.delete(id);
    const existingIdx = this.warehouseProducts.findIndex(p => p.id === id);
    if (existingIdx !== -1) {
      this.warehouseProducts[existingIdx] = newProd;
    } else {
      this.warehouseProducts.unshift(newProd);
    }

    this.bumpSlice('warehouses');
    this.persistToCloud('warehouseProducts', id, newProd, true);
    this.persistAll();
    this.notify();
    return { success: true, product: newProd };
  }

  public updateWarehouseProduct(id: string, updates: Partial<WarehouseProduct>): boolean {
    const idx = this.warehouseProducts.findIndex(p => p.id === id);
    if (idx === -1) return false;
    const current = this.warehouseProducts[idx];
    const actor = this.getCurrentUser();
    if (!actor || (actor.role !== 'admin' && !(actor.role === 'warehouse' && actor.warehouseId === current.warehouseId))) {
      return false;
    }
    const updated = { ...current, ...updates, lastUpdatedAt: new Date().toISOString() };
    if (updates.sellingPrice !== undefined || updates.discount !== undefined) {
      const sp = updates.sellingPrice ?? current.sellingPrice;
      const disc = updates.discount ?? current.discount;
      updated.netPrice = Math.max(0, Math.round((sp * (1 - (disc || 0) / 100)) * 100) / 100);
    }
    if (updated.quantity <= 0) {
      updated.quantity = 0;
      updated.status = 'out_of_stock';
    } else if (updates.status) {
      updated.status = updates.status;
    } else {
      updated.status = 'available';
    }
    this.warehouseProducts[idx] = updated;
    this.bumpSlice('warehouses');
    this.persistToCloud('warehouseProducts', id, updated, true);
    this.persistAll();
    this.notify();
    return true;
  }

  public deleteWarehouseProduct(id: string): boolean {
    const existing = this.warehouseProducts.find(p => p.id === id);
    if (!existing) return false;
    const actor = this.getCurrentUser();
    if (!actor || (actor.role !== 'admin' && !(actor.role === 'warehouse' && actor.warehouseId === existing.warehouseId))) {
      return false;
    }
    this.deletedWarehouseProductIds.add(id);
    this.warehouseProducts = this.warehouseProducts.filter(p => p.id !== id);
    this.bumpSlice('warehouses');
    if (this.isFirebaseConnected) {
      ensureFirebaseAuth()
        .then(() => deleteDoc(doc(db, 'warehouseProducts', id)))
        .catch(() => {});
    }
    this.persistAll();
    this.notify();
    return true;
  }

  public uploadWarehouseInventoryBatch(
    warehouseId: string, 
    items: {
      name: string;
      productCode?: string;
      barcode?: string;
      companyName?: string;
      unit?: string;
      quantity?: number;
      sellingPrice?: number;
      discount?: number;
      bonus?: string;
      minOrder?: number;
    }[]
  ): { added: number; updated: number } {
    const actor = this.getCurrentUser();
    if (!actor || (actor.role !== 'admin' && !(actor.role === 'warehouse' && actor.warehouseId === warehouseId))) {
      return { added: 0, updated: 0 };
    }
    const wh = this.getWarehouseById(warehouseId);
    if (!wh || !Array.isArray(items)) return { added: 0, updated: 0 };

    let added = 0;
    let updated = 0;
    const now = new Date().toISOString();
    const touchedProducts: WarehouseProduct[] = [];

    items.forEach((item, idx) => {
      if (!item.name || !item.name.trim()) return;
      const cleanName = item.name.trim();
      const matchedByName = !item.productCode
        ? this.warehouseProducts.find(
            p => p.warehouseId === warehouseId && p.name.trim().toLowerCase() === cleanName.toLowerCase()
          )
        : undefined;
      const code = (
        item.productCode ||
        matchedByName?.productCode ||
        `XLS-${Date.now().toString(36).slice(-4).toUpperCase()}-${idx + 1}`
      )
        .trim()
        .toUpperCase();
      const id = `${warehouseId}_${code}`;
      const sp = Number(item.sellingPrice) > 0 ? Number(item.sellingPrice) : 100;
      const disc = Math.min(99, Math.max(0, Number(item.discount) || 0));
      const net = Math.max(0, Math.round((sp * (1 - disc / 100)) * 100) / 100);
      const qty = item.quantity !== undefined ? Math.max(0, Math.floor(Number(item.quantity) || 0)) : 50;

      const prod: WarehouseProduct = {
        id,
        warehouseId,
        warehouseName: wh.name,
        productCode: code,
        barcode: item.barcode?.trim() || code,
        name: cleanName,
        companyName: item.companyName?.trim() || 'شركة أدوية',
        unit: item.unit?.trim() || 'علبة',
        quantity: qty,
        sellingPrice: sp,
        discount: disc,
        netPrice: net,
        bonus: item.bonus?.trim() || undefined,
        minOrder: item.minOrder && item.minOrder >= 1 ? Math.floor(item.minOrder) : 1,
        deliveryEstimate: 'خلال 24 ساعة',
        status: qty > 0 ? 'available' : 'out_of_stock',
        lastUpdatedAt: now
      };

      this.deletedWarehouseProductIds.delete(id);
      const existingIdx = this.warehouseProducts.findIndex(p => p.id === id);
      if (existingIdx !== -1) {
        this.warehouseProducts[existingIdx] = prod;
        updated++;
      } else {
        this.warehouseProducts.unshift(prod);
        added++;
      }
      touchedProducts.push(prod);
    });

    if (touchedProducts.length > 0 && this.isFirebaseConnected) {
      ensureFirebaseAuth()
        .then(async () => {
          for (let i = 0; i < touchedProducts.length; i += 350) {
            const chunk = touchedProducts.slice(i, i + 350);
            const batch = writeBatch(db);
            for (const prod of chunk) {
              batch.set(doc(db, 'warehouseProducts', prod.id), sanitizeForFirestore(prod), { merge: true });
            }
            await batch.commit();
          }
        })
        .catch(err => handleFirestoreError(err, OperationType.WRITE, 'warehouseProducts/batch', true));
    }

    this.bumpSlice('warehouses');
    this.persistAll();
    this.notify();
    return { added, updated };
  }

  public createWarehouseOrderFromPharmacy(params: {
    warehouseId: string;
    product: Product;
    quantity: number;
    repName?: string;
    repPhone?: string;
    deliveryNotes?: string;
  }): { success: boolean; order?: Order; error?: string } {
    const actor = this.getCurrentUser();
    if (!actor || (actor.role !== 'admin' && !(actor.role === 'warehouse' && actor.warehouseId === params.warehouseId))) {
      return { success: false, error: 'غير مصرح لك بإنشاء طلب توريد لهذا المستودع' };
    }
    const wh = this.getWarehouseById(params.warehouseId);
    if (!wh) {
      return { success: false, error: 'المستودع غير مسجل' };
    }
    const qty = Math.floor(Number(params.quantity));
    if (!Number.isFinite(qty) || qty <= 0) {
      return { success: false, error: 'يرجى إدخال كمية صحيحة أكبر من صفر' };
    }

    const liveProd = this.getProductById(params.product?.productId || '');
    if (!liveProd || liveProd.status !== 'available' || liveProd.quantity < qty) {
      return { success: false, error: 'الكمية المطلوبة غير متوفرة حالياً في صيدلية البائع' };
    }

    const orderId = generateUniqueId('ORD-WH');
    const unitPrice = Math.max(0, Number(liveProd.sellingPrice) || 0);
    const itemTotal = Math.round(unitPrice * qty * 100) / 100;
    const now = new Date().toISOString();

    const order: Order = {
      orderId,
      sourceType: 'pharmacy',
      buyerPharmacyId: wh.id,
      buyerPharmacyName: `مستودع ${wh.name} (طلب شراء رواكد نقدي)`,
      sellerPharmacyId: liveProd.sellerPharmacyId,
      sellerPharmacyName: liveProd.sellerPharmacyName,
      sellerGovernorate: liveProd.sellerGovernorate,
      sellerArea: liveProd.sellerArea,
      buyerGovernorate: wh.governorate,
      buyerArea: wh.area,
      buyerAddress: wh.address || 'مقر المستودع الرئيسي',
      buyerPhone: wh.phone,
      sellerPhone: this.pharmacies.find(p => p.pharmacyId === liveProd.sellerPharmacyId)?.phone || '',
      items: [
        {
          productId: liveProd.productId,
          name: liveProd.name,
          quantity: qty,
          unitPrice,
          discount: liveProd.discount,
          totalPrice: itemTotal,
          imageUrl: liveProd.imageUrl,
          unit: 'علبة'
        }
      ],
      subtotal: itemTotal,
      netTotal: itemTotal,
      deliveryFee: 0,
      total: itemTotal,
      status: 'pending',
      statusHistory: [
        { status: 'pending', changedAt: now, changedBy: wh.name, note: 'طلب شراء رواكد من مخزن' }
      ],
      deliveryMethod: 'pickup_from_seller',
      deliveryNotes: `استلام بواسطة مندوب المخزن (${params.repName || 'مندوب التوريد'} - ${params.repPhone || wh.phone}) والدفع نقداً عند الاستلام. ملاحظات: ${params.deliveryNotes || 'يرجى تجهيز الصنف والكمية'}`,
      createdAt: now
    };

    // Deduct stock from authoritative store product and persist to Firestore
    liveProd.quantity -= qty;
    if (liveProd.quantity <= 0) {
      liveProd.quantity = 0;
      liveProd.status = 'sold_out';
    }

    this.orders.unshift(order);
    this.bumpSlice(['orders', 'products']);
    this.persistToCloud('products', liveProd.productId, liveProd);
    this.persistToCloud('orders', orderId, order);
    this.persistAll();
    this.notify();
    return { success: true, order };
  }

  public createWarehouseB2BOrder(params: {
    buyerWarehouseId: string;
    sellerWarehouseId: string;
    product: WarehouseProduct;
    quantity: number;
    notes?: string;
  }): { success: boolean; order?: Order; error?: string } {
    const actor = this.getCurrentUser();
    if (!actor || (actor.role !== 'admin' && !(actor.role === 'warehouse' && actor.warehouseId === params.buyerWarehouseId))) {
      return { success: false, error: 'غير مصرح لك بتنفيذ طلب B2B لهذا المخزن' };
    }
    if (params.buyerWarehouseId === params.sellerWarehouseId) {
      return { success: false, error: 'لا يمكن إرسال طلب B2B من المخزن إلى نفسه' };
    }
    const buyer = this.getWarehouseById(params.buyerWarehouseId);
    const seller = this.getWarehouseById(params.sellerWarehouseId);
    if (!buyer || !seller) {
      return { success: false, error: 'أحد المخازن غير مسجل' };
    }
    const qty = Math.floor(Number(params.quantity));
    if (!Number.isFinite(qty) || qty <= 0) {
      return { success: false, error: 'يرجى إدخال كمية صحيحة أكبر من صفر' };
    }

    const liveProd = this.getWarehouseProductById(params.product?.id || '') || params.product;
    if (!liveProd || liveProd.status !== 'available' || liveProd.quantity < qty) {
      return { success: false, error: 'الكمية المطلوبة غير متوفرة في المخزن البائع' };
    }
    if (liveProd.minOrder && qty < liveProd.minOrder) {
      return { success: false, error: `الحد الأدنى للطلب من هذا الصنف هو ${liveProd.minOrder} علبة` };
    }

    const orderId = generateUniqueId('ORD-B2B');
    const unitPrice = Math.max(0, Number(liveProd.netPrice) || 0);
    const itemTotal = Math.round(unitPrice * qty * 100) / 100;
    const now = new Date().toISOString();

    const order: Order = {
      orderId,
      sourceType: 'warehouse',
      buyerPharmacyId: buyer.id,
      buyerPharmacyName: `مخزن ${buyer.name} (طلب جملة الجملة B2B)`,
      sellerPharmacyId: seller.id,
      sellerPharmacyName: `مخزن ${seller.name}`,
      warehouseId: seller.id,
      warehouseName: seller.name,
      buyerGovernorate: buyer.governorate,
      buyerArea: buyer.area,
      buyerAddress: buyer.address || 'مقر المستودع',
      buyerPhone: buyer.phone,
      sellerPhone: seller.phone || '01000000000',
      items: [
        {
          productId: liveProd.id,
          productCode: liveProd.productCode,
          name: liveProd.name,
          companyName: liveProd.companyName,
          quantity: qty,
          unitPrice,
          discount: liveProd.discount,
          totalPrice: itemTotal,
          unit: liveProd.unit || 'علبة'
        }
      ],
      subtotal: itemTotal,
      netTotal: itemTotal,
      deliveryFee: 0,
      total: itemTotal,
      status: 'pending',
      statusHistory: [
        { status: 'pending', changedAt: now, changedBy: buyer.name, note: 'أمر توريد جملة الجملة B2B' }
      ],
      deliveryMethod: 'warehouse_direct_delivery',
      deliveryNotes: `أمر توريد جملة الجملة B2B بين المخازن. ملاحظات: ${params.notes || 'تسليم بالسيارة المبردة والتفريغ بمقر المستودع'}`,
      createdAt: now
    };

    liveProd.quantity = Math.max(0, liveProd.quantity - qty);
    liveProd.lastUpdatedAt = now;
    if (liveProd.quantity <= 0) {
      liveProd.quantity = 0;
      liveProd.status = 'out_of_stock';
    }

    this.orders.unshift(order);
    this.bumpSlice(['orders', 'warehouses']);
    this.persistToCloud('warehouseProducts', liveProd.id, liveProd, true);
    this.persistToCloud('orders', orderId, order);
    this.persistAll();
    this.notify();
    return { success: true, order };
  }

  /**
   * REQUIREMENT #2 & #3:
   * Pharmacist searches for a medicine and sees offers grouped under the single medicine.
   * Compares between Warehouse A, Warehouse B, Warehouse C, with tags:
   * - Best Net Price (الأقل سعراً)
   * - Highest Discount (الأعلى خصماً)
   * - Highest Stock (الأكثر توافراً)
   */
  public getGroupedMedicineOffers(
    queryStr?: string, 
    sortBy: 'lowest_price' | 'highest_discount' | 'highest_stock' | 'name' = 'lowest_price'
  ): GroupedMedicineOffer[] {
    const activeWarehouseIds = new Set(this.warehouses.filter(w => w.status === 'active').map(w => w.id));
    const availableWhProducts = this.warehouseProducts.filter(p => 
      activeWarehouseIds.has(p.warehouseId) && 
      p.status === 'available' && 
      p.quantity > 0
    );

    // Group items by productCode (or barcode/name)
    const groupsMap = new Map<string, WarehouseProduct[]>();
    for (const p of availableWhProducts) {
      const code = p.productCode || p.barcode || p.name;
      if (!groupsMap.has(code)) {
        groupsMap.set(code, []);
      }
      groupsMap.get(code)!.push(p);
    }

    const result: GroupedMedicineOffer[] = [];
    for (const [code, offers] of groupsMap.entries()) {
      if (offers.length === 0) continue;
      const first = offers[0];

      const bestPriceOffer = [...offers].sort((a, b) => a.netPrice - b.netPrice)[0];
      const highestDiscountOffer = [...offers].sort((a, b) => b.discount - a.discount)[0];
      const highestStockOffer = [...offers].sort((a, b) => b.quantity - a.quantity)[0];
      const totalStockAvailable = offers.reduce((sum, o) => sum + o.quantity, 0);

      let sortedOffers = [...offers];
      if (sortBy === 'lowest_price') {
        sortedOffers.sort((a, b) => a.netPrice - b.netPrice);
      } else if (sortBy === 'highest_discount') {
        sortedOffers.sort((a, b) => b.discount - a.discount);
      } else if (sortBy === 'highest_stock') {
        sortedOffers.sort((a, b) => b.quantity - a.quantity);
      }

      // Pick medicine image
      let imageUrl = 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=500&auto=format&fit=crop&q=80';
      const safeCode = first?.productCode || '';
      const safeName = first?.name || '';
      if (safeCode.includes('AUG') || safeName.includes('Augmentin')) {
        imageUrl = 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=500&auto=format&fit=crop&q=80';
      } else if (safeCode.includes('CNC') || safeName.includes('Concor')) {
        imageUrl = 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=500&auto=format&fit=crop&q=80';
      } else if (safeCode.includes('VTC') || safeName.includes('Vitamin C')) {
        imageUrl = 'https://images.unsplash.com/photo-1577401239170-897942555fb3?w=500&auto=format&fit=crop&q=80';
      }

      result.push({
        productCode: code,
        barcode: first.barcode,
        name: first.name,
        companyName: first.companyName,
        unit: first.unit,
        imageUrl,
        offersCount: offers.length,
        bestNetPrice: bestPriceOffer.netPrice,
        highestDiscount: highestDiscountOffer.discount,
        totalStockAvailable,
        offers: sortedOffers,
        bestPriceOffer,
        highestDiscountOffer,
        highestStockOffer,
      });
    }

    let filtered = result;
    if (queryStr && queryStr.trim()) {
      const q = normalizeArabicText(queryStr);
      filtered = filtered.filter(item => {
        const matchName = normalizeArabicText(item.name).includes(q);
        const matchCode = (item.productCode || '').toLowerCase().includes(queryStr.toLowerCase().trim());
        const matchBarcode = (item.barcode || '').includes(queryStr.trim());
        const matchCompany = normalizeArabicText(item.companyName).includes(q);
        const matchAnyWarehouse = item.offers.some(o => normalizeArabicText(o.warehouseName).includes(q));
        return matchName || matchCode || matchBarcode || matchCompany || matchAnyWarehouse;
      });
    }

    if (sortBy === 'lowest_price') {
      filtered.sort((a, b) => a.bestNetPrice - b.bestNetPrice);
    } else if (sortBy === 'highest_discount') {
      filtered.sort((a, b) => b.highestDiscount - a.highestDiscount);
    } else if (sortBy === 'highest_stock') {
      filtered.sort((a, b) => b.totalStockAvailable - a.totalStockAvailable);
    } else {
      filtered.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    }

    return filtered;
  }

  // --- Cart Management (Multi-Warehouse & P2P) ---
  public getCartItems(): CartItem[] {
    if (!this.currentUserId) return [];
    return [...(this.carts[this.currentUserId] || [])];
  }

  /**
   * Add a medicine offer from a specific warehouse to the cart
   */
  public addToCartFromWarehouse(whProduct: WarehouseProduct, quantityToAdd: number = 1): { success: boolean; error?: string } {
    const currentPharmacy = this.getCurrentPharmacy();
    const user = this.getCurrentUser();
    if (!currentPharmacy || !user) {
      return { success: false, error: 'لا يمكن الشراء بدون حساب. يرجى تسجيل الدخول أو إنشاء حساب صيدلية أولاً.' };
    }
    if (user.role === 'warehouse') {
      return { success: false, error: 'حسابات المخازن مخصصة لإدارة التوريد والمبيعات، والشراء مخصص لحسابات الصيدليات والإدارة.' };
    }
    if (currentPharmacy.status === 'disabled' || currentPharmacy.status === 'rejected') {
      return { success: false, error: 'حساب الصيدلية غير مصرح له بإجراء عمليات الشراء.' };
    }
    const qty = Math.floor(Number(quantityToAdd));
    if (!Number.isFinite(qty) || qty <= 0) {
      return { success: false, error: 'يرجى إدخال كمية صحيحة أكبر من صفر.' };
    }
    const liveWhProd = this.getWarehouseProductById(whProduct.id) || whProduct;
    if (liveWhProd.quantity <= 0 || liveWhProd.status !== 'available') {
      return { success: false, error: 'عذراً، هذا الصنف غير متاح حالياً في هذا المخزن أو نفدت الكمية.' };
    }

    const userCart = this.getCartItems();
    const cartItemId = `wh_${liveWhProd.warehouseId}_${liveWhProd.productCode}`;
    const existingIndex = userCart.findIndex(item => item.productId === cartItemId);
    const currentQtyInCart = existingIndex > -1 ? userCart[existingIndex].quantity : 0;
    const requestedTotalQty = currentQtyInCart + qty;

    if (liveWhProd.minOrder && requestedTotalQty < liveWhProd.minOrder) {
      return {
        success: false,
        error: `الحد الأدنى لطلب هذا الصنف من المخزن هو ${liveWhProd.minOrder} علبة.`
      };
    }

    if (requestedTotalQty > liveWhProd.quantity) {
      return {
        success: false,
        error: `الكمية المطلوبة تتجاوز المتاح في سيرفر Orga للمخزن (المتبقي: ${liveWhProd.quantity} فقط)`
      };
    }

    if (existingIndex > -1) {
      userCart[existingIndex].quantity = requestedTotalQty;
      userCart[existingIndex].maxAvailable = liveWhProd.quantity;
      userCart[existingIndex].price = liveWhProd.netPrice;
      userCart[existingIndex].originalPrice = liveWhProd.sellingPrice;
      userCart[existingIndex].discount = liveWhProd.discount;
    } else {
      const wh = this.getWarehouseById(liveWhProd.warehouseId);
      userCart.push({
        productId: cartItemId,
        productCode: liveWhProd.productCode,
        barcode: liveWhProd.barcode,
        sourceType: 'warehouse',
        warehouseId: liveWhProd.warehouseId,
        warehouseName: liveWhProd.warehouseName,
        sellerPharmacyId: liveWhProd.warehouseId,
        sellerPharmacyName: liveWhProd.warehouseName,
        sellerGovernorate: wh?.governorate || 'القاهرة',
        sellerArea: wh?.area || 'المركز اللوجستي للمخزن',
        name: liveWhProd.name,
        companyName: liveWhProd.companyName,
        unit: liveWhProd.unit,
        imageUrl: liveWhProd.productCode.includes('PND') ? 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=500&auto=format&fit=crop&q=80' : 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=500&auto=format&fit=crop&q=80',
        quantity: qty,
        price: liveWhProd.netPrice,
        originalPrice: liveWhProd.sellingPrice,
        discount: liveWhProd.discount,
        maxAvailable: liveWhProd.quantity,
        addedAt: new Date().toISOString(),
      });
    }

    this.carts[this.currentUserId] = userCart;
    this.bumpSlice('cart');
    this.notify();
    return { success: true };
  }

  /**
   * Existing P2P Stagnant medicine cart addition (preserved without regression)
   */
  public addToCart(product: Product, quantityToAdd: number = 1): { success: boolean; error?: string } {
    const currentPharmacy = this.getCurrentPharmacy();
    const user = this.getCurrentUser();
    if (!currentPharmacy || !user) {
      return { success: false, error: 'لا يمكن الشراء بدون حساب. يرجى تسجيل الدخول أو إنشاء حساب صيدلية أولاً.' };
    }
    if (user.role === 'warehouse') {
      return { success: false, error: 'حساب المخزن مخصص للتوريد فقط.' };
    }
    const qty = Math.floor(Number(quantityToAdd));
    if (!Number.isFinite(qty) || qty <= 0) {
      return { success: false, error: 'يرجى إدخال كمية صحيحة أكبر من صفر.' };
    }
    const liveProduct = this.getProductById(product.productId) || product;
    if (liveProduct.sellerPharmacyId === currentPharmacy.pharmacyId) {
      return { success: false, error: 'هذا الصنف معروض من صيدليتك! لا يمكن شراء عروضك الخاصة.' };
    }
    if (liveProduct.quantity <= 0 || liveProduct.status !== 'available') {
      return { success: false, error: 'عذراً، هذا الصنف غير متاح حالياً أو نفدت الكمية' };
    }

    const userCart = this.getCartItems();
    const existingIndex = userCart.findIndex(item => item.productId === liveProduct.productId);
    const currentQtyInCart = existingIndex > -1 ? userCart[existingIndex].quantity : 0;
    const requestedTotalQty = currentQtyInCart + qty;

    if (requestedTotalQty > liveProduct.quantity) {
      return { 
        success: false, 
        error: `الكمية المطلوبة تتجاوز المتاح (المتبقي: ${liveProduct.quantity} فقط)` 
      };
    }

    if (existingIndex > -1) {
      userCart[existingIndex].quantity = requestedTotalQty;
      userCart[existingIndex].maxAvailable = liveProduct.quantity;
      userCart[existingIndex].price = liveProduct.sellingPrice;
      userCart[existingIndex].originalPrice = liveProduct.originalPrice;
      userCart[existingIndex].discount = liveProduct.discount;
    } else {
      const sellerPharmacy = this.getPharmacyById(liveProduct.sellerPharmacyId);
      userCart.push({
        productId: liveProduct.productId,
        sourceType: 'pharmacy',
        sellerPharmacyId: liveProduct.sellerPharmacyId,
        sellerPharmacyName: liveProduct.sellerPharmacyName,
        sellerGovernorate: liveProduct.sellerGovernorate || sellerPharmacy?.governorate,
        sellerArea: liveProduct.sellerArea || sellerPharmacy?.area,
        sellerLat: liveProduct.sellerLat || sellerPharmacy?.latitude,
        sellerLng: liveProduct.sellerLng || sellerPharmacy?.longitude,
        name: liveProduct.name,
        imageUrl: liveProduct.imageUrl,
        quantity: qty,
        price: liveProduct.sellingPrice,
        originalPrice: liveProduct.originalPrice,
        discount: liveProduct.discount,
        maxAvailable: liveProduct.quantity,
        addedAt: new Date().toISOString(),
      });
    }

    this.carts[this.currentUserId] = userCart;
    this.bumpSlice('cart');
    this.notify();
    return { success: true };
  }

  public updateCartQuantity(productId: string, newQty: number): { success: boolean; error?: string } {
    if (!this.currentUserId) return { success: false, error: 'يرجى تسجيل الدخول أولاً' };
    const userCart = this.getCartItems();
    const item = userCart.find(i => i.productId === productId);
    if (!item) return { success: false, error: 'الصنف غير موجود بالسلة' };

    if (newQty <= 0) {
      this.removeFromCart(productId);
      return { success: true };
    }

    if (newQty > item.maxAvailable) {
      return { success: false, error: `الحد الأقصى المتاح من هذا الصنف هو ${item.maxAvailable}` };
    }

    item.quantity = newQty;
    this.carts[this.currentUserId] = [...userCart];
    this.bumpSlice('cart');
    this.notify();
    return { success: true };
  }

  public removeFromCart(productId: string) {
    if (!this.currentUserId) return;
    const userCart = this.getCartItems().filter(i => i.productId !== productId);
    this.carts[this.currentUserId] = userCart;
    this.bumpSlice('cart');
    this.notify();
  }

  public clearCart() {
    if (!this.currentUserId) return;
    this.carts[this.currentUserId] = [];
    this.bumpSlice('cart');
    this.notify();
  }

  // --- Multi-Warehouse Checkout & Orga Invoicing ---
  /**
   * CRITICAL REQUIREMENTS (#6, #7, #8, #9, #10, #11, #16, #17):
   * 1. Live Stock Check from Orga Integration Gateway before confirmation.
   * 2. Split order into discrete Orders by warehouseId, tied by purchaseGroupId.
   * 3. Submit directly to Orga Integration Gateway.
   * 4. Receive official Orga invoice details and associate them with the orders.
   * 5. Strict Idempotency Key protection to prevent duplicate invoices.
   */
  public async checkoutOrders(
    deliveryNotes?: string, 
    buyerTaxNumber?: string,
    clientRequestKey?: string
  ): Promise<{ 
    success: boolean; 
    error?: string; 
    createdOrders?: Order[]; 
    purchaseGroupId?: string;
    invoiceCount?: number;
  }> {
    if (this.isCheckingOut) {
      return { success: false, error: 'جاري تنفيذ طلبك بالفعل، يرجى عدم الضغط مرتين.' };
    }

    if (clientRequestKey) {
      const existingGroup = this.orderGroups.find(g => g.clientRequestKey === clientRequestKey);
      if (existingGroup) {
        const existingOrders = this.orders.filter(o => o.purchaseGroupId === existingGroup.purchaseGroupId);
        return {
          success: true,
          createdOrders: existingOrders,
          purchaseGroupId: existingGroup.purchaseGroupId,
          invoiceCount: existingOrders.filter(o => Boolean(o.invoiceNumber)).length,
        };
      }
    }

    this.isCheckingOut = true;
    try {
      const buyerPharmacy = this.getCurrentPharmacy();
      const user = this.getCurrentUser();
      if (!buyerPharmacy || !user) {
        return { success: false, error: 'لا يمكن إتمام الطلب بدون حساب صيدلية مسجل.' };
      }
      if (user.role === 'warehouse') {
        return { success: false, error: 'حسابات المخازن مخصصة لإدارة التوريد والمبيعات، والشراء مخصص لحسابات الصيدليات والإدارة.' };
      }
      if (buyerPharmacy.status === 'disabled' || buyerPharmacy.status === 'rejected' || buyerPharmacy.status === 'pending') {
        return { success: false, error: 'حساب الصيدلية غير مفعل لإتمام الشراء.' };
      }

      const cartItems = this.getCartItems();
      if (cartItems.length === 0) {
        return { success: false, error: 'سلة المشتريات فارغة.' };
      }

      // 1. Validate quantities, ownership, live prices, and warehouse minimum order rules
      const warehouseItemsByWh: Record<string, CartItem[]> = {};
      for (const item of cartItems) {
        if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
          return { success: false, error: `كمية غير صالحة للصنف (${item.name})` };
        }
        if (item.sourceType === 'warehouse' && item.warehouseId) {
          const liveWhProd = this.getWarehouseProductById(`wh_${item.warehouseId}_${item.productCode || item.productId}`)
            || this.warehouseProducts.find(p => p.warehouseId === item.warehouseId && p.productCode === item.productCode);
          if (!liveWhProd || liveWhProd.status !== 'available') {
            return { success: false, error: `الصنف (${item.name}) غير متاح حالياً في المخزن` };
          }
          if (liveWhProd.minOrder && item.quantity < liveWhProd.minOrder) {
            return { success: false, error: `الحد الأدنى للطلب من (${liveWhProd.name}) هو ${liveWhProd.minOrder} علبة` };
          }
          if (!warehouseItemsByWh[item.warehouseId]) {
            warehouseItemsByWh[item.warehouseId] = [];
          }
          warehouseItemsByWh[item.warehouseId].push(item);
        } else {
          const liveProduct = this.getProductById(item.productId);
          if (!liveProduct || liveProduct.status !== 'available') {
            return { success: false, error: `الصنف ${item.name} لم يعد متوفراً بالسوق` };
          }
          if (liveProduct.sellerPharmacyId === buyerPharmacy.pharmacyId) {
            return { success: false, error: `لا يمكنك شراء عرضك الخاص (${liveProduct.name})` };
          }
          if (item.quantity > liveProduct.quantity) {
            return {
              success: false,
              error: `الكمية المطلوبة من (${item.name}) أكبر من المتاح حالياً (${liveProduct.quantity})`
            };
          }
        }
      }

      // Verify per-warehouse minimum order subtotal using authoritative catalog prices
      for (const whId of Object.keys(warehouseItemsByWh)) {
        const whInfo = this.getWarehouseById(whId);
        const whSubtotal = warehouseItemsByWh[whId].reduce((sum, it) => {
          const liveWhProd = this.warehouseProducts.find(
            p => p.warehouseId === whId && (p.productCode === it.productCode || p.id === it.productId)
          );
          const authoritativePrice = liveWhProd ? liveWhProd.netPrice : it.price;
          return sum + authoritativePrice * it.quantity;
        }, 0);
        const minVal = Number(whInfo?.minOrderValue || 0);
        if (minVal > 0 && whSubtotal < minVal) {
          return {
            success: false,
            error: `الحد الأدنى للطلب من ${whInfo?.name || 'المخزن'} هو ${minVal} ج.م (إجمالي أصنافك الحالية ${whSubtotal.toFixed(2)} ج.م).`
          };
        }
      }

      // 2. Live Stock Check via Orga Integration Gateway for Warehouse Items
      for (const whId in warehouseItemsByWh) {
        const items = warehouseItemsByWh[whId];
        const stockCheckItems = items.map(it => ({
          productCode: it.productCode || it.productId,
          requestedQuantity: it.quantity,
        }));

        try {
          const stockResult = await orgaGateway.verifyLiveStock(whId, stockCheckItems);
          if (!stockResult.allAvailable) {
            const failedItem = stockResult.items.find(i => !i.isAvailable);
            const whName = stockResult.warehouseName || 'المخزن';
            return {
              success: false,
              error: failedItem 
                ? `الكمية المتاحة تغيرت، يرجى تعديل الكمية. (الصنف: ${failedItem.name} في ${whName} المتاح حالياً: ${failedItem.availableQuantity}، المطلوب: ${failedItem.requestedQuantity})`
                : `الكمية المتاحة تغيرت في نظام المخزن، يرجى تعديل الكمية.`
            };
          }
        } catch (e: any) {
          this.recordOperationalEvent('orga', 'error', `فشل فحص الرصيد اللحظي للمخزن ${whId}: ${e?.message || 'خطأ شبكة'}`, 'ORGA_STOCK_CHECK_ERROR');
          return {
            success: false,
            error: `تعذر الاتصال ببوابة فحص الرصيد اللحظي لسيرفر Orga: ${e?.message || 'خطأ في الشبكة'}`
          };
        }
      }

      // 3. Single Purchase Group ID & Split Orders by Vendor
      const purchaseGroupId = generateUniqueId('PG');
      const now = new Date().toISOString();

      const groupedByVendor: Record<string, {
        sourceType: 'warehouse' | 'pharmacy';
        vendorId: string;
        vendorName: string;
        items: CartItem[];
      }> = {};

      for (const it of cartItems) {
        if (it.sourceType === 'warehouse' && it.warehouseId) {
          const key = `wh_${it.warehouseId}`;
          if (!groupedByVendor[key]) {
            groupedByVendor[key] = {
              sourceType: 'warehouse',
              vendorId: it.warehouseId,
              vendorName: it.warehouseName || it.sellerPharmacyName,
              items: [],
            };
          }
          groupedByVendor[key].items.push(it);
        } else {
          const key = `pharm_${it.sellerPharmacyId}`;
          if (!groupedByVendor[key]) {
            groupedByVendor[key] = {
              sourceType: 'pharmacy',
              vendorId: it.sellerPharmacyId,
              vendorName: it.sellerPharmacyName,
              items: [],
            };
          }
          groupedByVendor[key].items.push(it);
        }
      }

      const createdOrders: Order[] = [];
      let issuedInvoicesCount = 0;
      const currentYear = new Date().getFullYear();

      for (const vendorKey in groupedByVendor) {
        const vendorGroup = groupedByVendor[vendorKey];
        const orderId = generateUniqueId(`ORD-${currentYear}`);
        const idempotencyKey = `idemp-${orderId}`;
        const isWarehouse = vendorGroup.sourceType === 'warehouse';

        // Recompute prices from authoritative catalog records (tamper protection)
        const orderItems: OrderItem[] = vendorGroup.items.map(it => {
          let unitPrice = it.price;
          let discountPct = it.discount || 0;
          if (isWarehouse && it.warehouseId) {
            const liveWh = this.warehouseProducts.find(
              p => p.warehouseId === it.warehouseId && (p.productCode === it.productCode || p.id === it.productId)
            );
            if (liveWh) {
              unitPrice = liveWh.netPrice;
              discountPct = liveWh.discount || 0;
            }
          } else {
            const liveProd = this.getProductById(it.productId);
            if (liveProd) {
              unitPrice = liveProd.sellingPrice;
              discountPct = liveProd.discount || 0;
            }
          }
          unitPrice = Math.max(0, Number(unitPrice) || 0);
          return {
            productId: it.productId,
            productCode: it.productCode || it.productId,
            barcode: it.barcode,
            name: it.name,
            companyName: it.companyName,
            unit: it.unit,
            quantity: it.quantity,
            unitPrice,
            discount: discountPct,
            totalPrice: Math.round(it.quantity * unitPrice * 100) / 100,
            imageUrl: it.imageUrl,
          };
        });

        const netTotal = Math.round(orderItems.reduce((acc, curr) => acc + curr.totalPrice, 0) * 100) / 100;
        const subtotal = Math.round(orderItems.reduce((acc, curr) => {
          const factor = curr.discount && curr.discount < 100 ? (1 - curr.discount / 100) : 1;
          return acc + (curr.unitPrice / factor) * curr.quantity;
        }, 0) * 100) / 100;
        const discount = Math.max(0, Math.round((subtotal - netTotal) * 100) / 100);
        const deliveryFee = 0;
        const total = netTotal + deliveryFee;

        const whInfo = isWarehouse ? this.getWarehouseById(vendorGroup.vendorId) : undefined;
        const sellerPharmacy = !isWarehouse ? this.getPharmacyById(vendorGroup.vendorId) : undefined;

        const newOrder: Order = {
          orderId,
          purchaseGroupId,
          clientRequestKey,
          sourceType: vendorGroup.sourceType,
          buyerPharmacyId: buyerPharmacy.pharmacyId,
          buyerPharmacyName: buyerPharmacy.name,
          buyerPhone: buyerPharmacy.phone,
          buyerGovernorate: buyerPharmacy.governorate,
          buyerArea: buyerPharmacy.area,
          buyerAddress: `${buyerPharmacy.governorate} - ${buyerPharmacy.area} (${buyerPharmacy.address})`,
          buyerLat: buyerPharmacy.latitude,
          buyerLng: buyerPharmacy.longitude,
          warehouseId: isWarehouse ? vendorGroup.vendorId : undefined,
          warehouseName: isWarehouse ? (whInfo?.name || vendorGroup.vendorName) : undefined,
          sellerPharmacyId: isWarehouse ? vendorGroup.vendorId : (sellerPharmacy?.pharmacyId || vendorGroup.vendorId),
          sellerPharmacyName: vendorGroup.vendorName,
          sellerPhone: isWarehouse ? (whInfo?.phone || '16400') : (sellerPharmacy?.phone || ''),
          sellerGovernorate: isWarehouse ? (whInfo?.governorate || 'القاهرة') : (sellerPharmacy?.governorate || 'القاهرة'),
          sellerArea: isWarehouse ? (whInfo?.area || 'المركز اللوجستي') : (sellerPharmacy?.area || 'المنطقة الرئيسية'),
          sellerAddress: isWarehouse ? whInfo?.address : sellerPharmacy?.address,
          items: orderItems,
          subtotal,
          discount,
          netTotal,
          deliveryFee,
          total,
          status: 'pending',
          statusHistory: [
            { status: 'pending', changedAt: now, changedBy: buyerPharmacy.name, note: 'إنشاء الطلب من سلة المشتريات' }
          ],
          integrationStatus: isWarehouse ? 'pending' : 'not_applicable',
          idempotencyKey,
          deliveryMethod: isWarehouse ? 'warehouse_direct_delivery' : 'delivery_by_platform',
          deliveryNotes: deliveryNotes?.trim() || (isWarehouse ? 'طلب شراء مباشر من المخزن - توصيل سريع معتمد' : 'طلب تبادل صيدليات'),
          createdAt: now,
        };

        if (isWarehouse) {
          // Deduct stock from authoritative warehouseProducts record and persist
          for (const it of vendorGroup.items) {
            const whIdx = this.warehouseProducts.findIndex(
              p => p.warehouseId === vendorGroup.vendorId && (p.id === it.productId || p.productCode === it.productCode)
            );
            if (whIdx !== -1) {
              const liveWh = this.warehouseProducts[whIdx];
              const newWhQty = Math.max(0, liveWh.quantity - it.quantity);
              this.warehouseProducts[whIdx] = {
                ...liveWh,
                quantity: newWhQty,
                status: newWhQty === 0 ? 'out_of_stock' : liveWh.status,
                lastUpdatedAt: now,
              };
              this.bumpSlice('warehouses');
              this.persistToCloud('warehouseProducts', liveWh.id, this.warehouseProducts[whIdx], true);
            }
          }
          try {
            const invoiceResponse = await orgaGateway.submitOrderAndGenerateInvoice(
              newOrder,
              idempotencyKey,
              buyerTaxNumber
            );

            if (invoiceResponse.success) {
              newOrder.status = 'invoiced';
              newOrder.integrationStatus = 'synced';
              newOrder.invoiceId = invoiceResponse.invoiceId;
              newOrder.invoiceNumber = invoiceResponse.invoiceNumber;
              newOrder.invoiceDate = invoiceResponse.invoiceDate;
              newOrder.invoiceTotal = invoiceResponse.invoiceTotal;
              newOrder.confirmedAt = new Date().toISOString();
              newOrder.statusHistory?.push({
                status: 'invoiced',
                changedAt: newOrder.confirmedAt,
                changedBy: 'OrgaGateway',
                note: `إصدار فاتورة رقم ${invoiceResponse.invoiceNumber}`,
              });
              issuedInvoicesCount++;
            } else {
              newOrder.status = 'error';
              newOrder.integrationStatus = 'error';
              newOrder.errorCode = invoiceResponse.errorCode || 'ORGA_SUBMISSION_FAILED';
              newOrder.errorMessage = invoiceResponse.message || 'فشل الترحيل إلى Orga';
              newOrder.lastAttemptAt = new Date().toISOString();
              newOrder.statusHistory?.push({
                status: 'error',
                changedAt: newOrder.lastAttemptAt,
                changedBy: 'OrgaGateway',
                note: newOrder.errorMessage,
              });
              this.recordOperationalEvent('orga', 'error', `فشل ترحيل طلب ${orderId}: ${newOrder.errorMessage}`, newOrder.errorCode);
            }
          } catch (err: any) {
            newOrder.status = 'error';
            newOrder.integrationStatus = 'error';
            newOrder.errorCode = 'ORGA_NETWORK_EXCEPTION';
            newOrder.errorMessage = err?.message || 'خطأ أثناء الاتصال ببوابة Orga';
            newOrder.lastAttemptAt = new Date().toISOString();
            newOrder.statusHistory?.push({
              status: 'error',
              changedAt: newOrder.lastAttemptAt,
              changedBy: 'OrgaGateway',
              note: newOrder.errorMessage,
            });
            this.recordOperationalEvent('orga', 'error', `استثناء شبكة للطلب ${orderId}: ${newOrder.errorMessage}`, 'ORGA_NETWORK_EXCEPTION');
          }
        } else {
          // P2P Pharmacy Offer authoritative stock decrement (bypass seller-only guard safely inside store checkout)
          for (const it of vendorGroup.items) {
            const idx = this.products.findIndex(p => p.productId === it.productId);
            if (idx !== -1) {
              const prod = this.products[idx];
              const newStock = Math.max(0, prod.quantity - it.quantity);
              this.products[idx] = {
                ...prod,
                quantity: newStock,
                status: newStock === 0 ? 'sold_out' : prod.status,
              };
              this.bumpSlice('products');
              this.persistToCloud('products', prod.productId, this.products[idx]);
            }
          }
        }

        createdOrders.push(newOrder);
        this.persistToCloud('orders', orderId, newOrder);
      }

      const orderGroup: OrderGroup = {
        purchaseGroupId,
        clientRequestKey,
        buyerPharmacyId: buyerPharmacy.pharmacyId,
        buyerPharmacyName: buyerPharmacy.name,
        orderIds: createdOrders.map(o => o.orderId),
        totalAmount: createdOrders.reduce((sum, o) => sum + o.netTotal, 0),
        warehouseCount: Object.keys(groupedByVendor).length,
        createdAt: now,
      };
      this.orderGroups.unshift(orderGroup);
      this.persistToCloud('orderGroups', purchaseGroupId, orderGroup);

      this.orders.unshift(...createdOrders);
      this.bumpSlice(['orders', 'cart']);
      this.clearCart();
      this.notify();

      this.refreshWarehouseProductsFromOrga();

      return {
        success: true,
        createdOrders,
        purchaseGroupId,
        invoiceCount: issuedInvoicesCount,
      };
    } finally {
      this.isCheckingOut = false;
    }
  }

  /**
   * REQUIREMENT #17: Retry sending order to Orga using the saved idempotencyKey
   */
  public async retryOrgaIntegration(orderId: string): Promise<{ success: boolean; message: string }> {
    const order = this.orders.find(o => o.orderId === orderId);
    if (!order) return { success: false, message: 'الطلب غير موجود' };
    if (!order.warehouseId) return { success: false, message: 'الطلب غير مخصص لمخزن' };
    if (order.integrationStatus === 'synced' && order.invoiceNumber) {
      return { success: true, message: `الفاتورة صادرة مسبقاً برقم: ${order.invoiceNumber}` };
    }

    const idempotencyKey = order.idempotencyKey || `idemp-${order.orderId}`;
    order.idempotencyKey = idempotencyKey;

    try {
      const invoiceResponse = await orgaGateway.submitOrderAndGenerateInvoice(order, idempotencyKey);
      if (invoiceResponse.success) {
        order.status = 'invoiced';
        order.integrationStatus = 'synced';
        order.invoiceId = invoiceResponse.invoiceId;
        order.invoiceNumber = invoiceResponse.invoiceNumber;
        order.invoiceDate = invoiceResponse.invoiceDate;
        order.invoiceTotal = invoiceResponse.invoiceTotal;
        order.confirmedAt = order.confirmedAt || new Date().toISOString();
        order.errorCode = undefined;
        order.errorMessage = undefined;
        order.statusHistory = order.statusHistory || [];
        order.statusHistory.push({
          status: 'invoiced',
          changedAt: new Date().toISOString(),
          changedBy: 'OrgaRetry',
          note: `إعادة المحاولة ناجحة - فاتورة ${order.invoiceNumber}`,
        });
        this.persistToCloud('orders', orderId, order);
        this.bumpSlice('orders');
        this.notify();
        return { success: true, message: `تم إصدار الفاتورة في Orga بنجاح: ${order.invoiceNumber}` };
      } else {
        order.status = 'error';
        order.integrationStatus = 'error';
        order.errorCode = invoiceResponse.errorCode;
        order.errorMessage = invoiceResponse.message;
        order.lastAttemptAt = new Date().toISOString();
        this.recordOperationalEvent('orga', 'error', `فشلت إعادة محاولة Orga للطلب ${orderId}: ${order.errorMessage}`, order.errorCode);
        this.persistToCloud('orders', orderId, order);
        this.bumpSlice('orders');
        this.notify();
        return { success: false, message: invoiceResponse.message || 'فشلت إعادة المحاولة' };
      }
    } catch (err: any) {
      order.status = 'error';
      order.integrationStatus = 'error';
      order.errorMessage = err?.message || 'خطأ في الشبكة';
      order.lastAttemptAt = new Date().toISOString();
      this.recordOperationalEvent('orga', 'error', `استثناء أثناء إعادة محاولة الطلب ${orderId}: ${order.errorMessage}`, 'ORGA_RETRY_EXCEPTION');
      this.persistToCloud('orders', orderId, order);
      this.bumpSlice('orders');
      this.notify();
      return { success: false, message: err?.message || 'خطأ أثناء الاتصال ببوابة Orga' };
    }
  }

  // --- Orders & Queries ---
  public getOrders(filters?: {
    buyerPharmacyId?: string;
    sellerPharmacyId?: string;
    warehouseId?: string;
    status?: OrderStatus;
  }): Order[] {
    let list = [...this.orders];

    if (filters?.buyerPharmacyId) {
      list = list.filter(o => o.buyerPharmacyId === filters.buyerPharmacyId);
    }
    if (filters?.sellerPharmacyId) {
      list = list.filter(o => o.sellerPharmacyId === filters.sellerPharmacyId || o.warehouseId === filters.sellerPharmacyId);
    }
    if (filters?.warehouseId) {
      list = list.filter(o => o.warehouseId === filters.warehouseId);
    }
    if (filters?.status) {
      list = list.filter(o => o.status === filters.status);
    }

    return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  public getOrderById(orderId: string): Order | undefined {
    return this.orders.find(o => o.orderId === orderId);
  }

  public getOrderGroups(): OrderGroup[] {
    return [...this.orderGroups];
  }

  private restoreOrderStock(order: Order): boolean {
    if (order.stockRestored) return false;
    let restoredAny = false;
    const isCosmOrder = order.orderId.includes('COSM') || order.sellerPharmacyId === 'platform-admin';

    for (const item of order.items || []) {
      const qty = Math.max(0, Number(item.quantity) || 0);
      if (qty <= 0) continue;

      if (isCosmOrder) {
        const cIdx = this.cosmetics.findIndex(c => c.id === item.productId);
        if (cIdx !== -1) {
          this.cosmetics[cIdx] = {
            ...this.cosmetics[cIdx],
            quantity: this.cosmetics[cIdx].quantity + qty,
            status: 'available',
          };
          this.persistToCloud('cosmetics', this.cosmetics[cIdx].id, this.cosmetics[cIdx]);
          this.bumpSlice('cosmetics');
          restoredAny = true;
        }
      } else if (order.sourceType === 'pharmacy') {
        const pIdx = this.products.findIndex(p => p.productId === item.productId);
        if (pIdx !== -1) {
          const prevStatus = this.products[pIdx].status;
          this.products[pIdx] = {
            ...this.products[pIdx],
            quantity: this.products[pIdx].quantity + qty,
            status: prevStatus === 'sold_out' ? 'available' : prevStatus,
          };
          this.persistToCloud('products', this.products[pIdx].productId, this.products[pIdx]);
          this.bumpSlice('products');
          restoredAny = true;
        }
      } else if (order.warehouseId) {
        const whIdx = this.warehouseProducts.findIndex(
          wp => wp.warehouseId === order.warehouseId && (wp.id === item.productId || wp.productCode === item.productCode)
        );
        if (whIdx !== -1) {
          this.warehouseProducts[whIdx].quantity += qty;
          this.warehouseProducts[whIdx].lastUpdatedAt = new Date().toISOString();
          if (this.warehouseProducts[whIdx].quantity > 0) {
            this.warehouseProducts[whIdx].status = 'available';
          }
          this.persistToCloud('warehouseProducts', this.warehouseProducts[whIdx].id, this.warehouseProducts[whIdx], true);
          this.bumpSlice('warehouses');
          restoredAny = true;
        }
      }
    }

    order.stockRestored = true;
    return restoredAny;
  }

  public updateOrderStatus(
    orderId: string, 
    newStatus: OrderStatus, 
    details?: {
      deliveryMethod?: DeliveryMethod;
      shippingCompany?: string;
      trackingNumber?: string;
      deliveryNotes?: string;
    }
  ): boolean {
    const actor = this.getCurrentUser();
    const order = this.orders.find(o => o.orderId === orderId);
    if (!order || !actor) return false;

    const isAdmin = actor.role === 'admin';
    const isOwningWarehouse = actor.role === 'warehouse' && Boolean(order.warehouseId && order.warehouseId === actor.warehouseId);
    const isOwningSeller = actor.role === 'pharmacy' && Boolean(actor.pharmacyId && order.sellerPharmacyId === actor.pharmacyId);
    const isBuyerCancellingPending =
      (
        (actor.role === 'pharmacy' && Boolean(actor.pharmacyId && order.buyerPharmacyId === actor.pharmacyId)) ||
        (actor.role === 'warehouse' && Boolean(actor.warehouseId && order.buyerPharmacyId === actor.warehouseId))
      ) &&
      order.status === 'pending' &&
      newStatus === 'cancelled';

    if (!isAdmin && !isOwningWarehouse && !isOwningSeller && !isBuyerCancellingPending) {
      this.recordOperationalEvent('security', 'warning', `محاولة غير مصرح بها لتغيير حالة الطلب ${orderId}`, 'ORDER_RBAC_DENIED');
      return false;
    }

    const ALLOWED_TRANSITIONS: Record<OrderStatus, Set<OrderStatus>> = {
      pending: new Set(['pending', 'received', 'processing', 'confirmed', 'invoiced', 'shipping', 'delivered', 'rejected', 'cancelled', 'error']),
      received: new Set(['received', 'processing', 'confirmed', 'invoiced', 'shipping', 'delivered', 'rejected', 'cancelled']),
      processing: new Set(['processing', 'confirmed', 'invoiced', 'shipping', 'delivered', 'rejected', 'cancelled', 'error']),
      invoiced: new Set(['invoiced', 'processing', 'confirmed', 'shipping', 'delivered', 'rejected', 'cancelled']),
      confirmed: new Set(['confirmed', 'invoiced', 'shipping', 'delivered', 'completed', 'rejected', 'cancelled']),
      shipping: new Set(['shipping', 'delivered', 'completed', 'rejected', 'cancelled']),
      error: new Set(['error', 'pending', 'invoiced', 'confirmed', 'rejected', 'cancelled']),
      delivered: new Set(['delivered', 'completed']),
      completed: new Set(['completed']),
      rejected: new Set(['rejected']),
      cancelled: new Set(['cancelled']),
    };

    const allowed = ALLOWED_TRANSITIONS[order.status];
    if (allowed && !allowed.has(newStatus)) {
      this.recordOperationalEvent('order', 'warning', `انتقال حالة غير مسموح للطلب ${orderId}: ${order.status} -> ${newStatus}`, 'INVALID_ORDER_TRANSITION');
      return false;
    }

    order.status = newStatus;

    if (details?.deliveryMethod) order.deliveryMethod = details.deliveryMethod;
    if (details?.shippingCompany !== undefined) order.shippingCompany = details.shippingCompany;
    if (details?.trackingNumber !== undefined) order.trackingNumber = details.trackingNumber;
    if (details?.deliveryNotes !== undefined) order.deliveryNotes = details.deliveryNotes;

    const now = new Date().toISOString();
    if (newStatus === 'confirmed' && !order.confirmedAt) order.confirmedAt = now;
    if ((newStatus === 'delivered' || newStatus === 'completed') && !order.deliveredAt) order.deliveredAt = now;

    if (newStatus === 'rejected' || newStatus === 'cancelled') {
      this.restoreOrderStock(order);
    }

    order.statusHistory = order.statusHistory || [];
    order.statusHistory.push({
      status: newStatus,
      changedAt: now,
      changedBy: actor.name || actor.role,
      note: details?.deliveryNotes,
    });

    this.persistToCloud('orders', orderId, order);
    this.bumpSlice('orders');
    this.notify();
    return true;
  }

  public async deleteOrder(orderId: string, restoreStock: boolean = false): Promise<boolean> {
    if (this.getCurrentUser()?.role !== 'admin') return false;
    const order = this.orders.find(o => o.orderId === orderId);
    if (!order) return false;

    if (restoreStock && order.status !== 'delivered' && order.status !== 'completed') {
      this.restoreOrderStock(order);
    }

    this.deletedOrderIds.add(orderId);
    this.orders = this.orders.filter(o => o.orderId !== orderId);
    this.bumpSlice('orders');
    this.persistAll();
    this.notify();

    if (this.isFirebaseConnected) {
      (async () => {
        try {
          await ensureFirebaseAuth();
          await deleteDoc(doc(db, 'orders', orderId)).catch(() => {});
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `orders/${orderId}`, true);
        }
      })();
    }

    return true;
  }

  public async deleteOrders(orderIds: string[], restoreStock: boolean = false): Promise<number> {
    if (this.getCurrentUser()?.role !== 'admin') return 0;
    let count = 0;
    for (const id of orderIds) {
      const ok = await this.deleteOrder(id, restoreStock);
      if (ok) count++;
    }
    return count;
  }

  public async clearOrders(filterType: 'all' | 'delivered_or_rejected' | 'pending' = 'delivered_or_rejected'): Promise<{ count: number }> {
    if (this.getCurrentUser()?.role !== 'admin') return { count: 0 };
    let targetOrders: Order[] = [];
    if (filterType === 'delivered_or_rejected') {
      targetOrders = this.orders.filter(o => o.status === 'delivered' || o.status === 'rejected');
    } else if (filterType === 'pending') {
      targetOrders = this.orders.filter(o => o.status === 'pending');
    } else {
      targetOrders = [...this.orders];
    }

    const ids = targetOrders.map(o => o.orderId);
    const count = await this.deleteOrders(ids, false);
    return { count };
  }

  // --- Stagnant Products & P2P Offers (Preserved) ---
  public getProducts(category?: ProductCategory | 'all'): Product[] {
    if (!category || category === 'all') {
      return [...this.products];
    }
    return this.products.filter(p => p.category === category);
  }

  public getProductById(productId: string): Product | undefined {
    return this.products.find(p => p.productId === productId);
  }

  public addOffer(offerData: Omit<Product, 'productId' | 'sellerPharmacyId' | 'sellerPharmacyName' | 'status' | 'createdAt'>): { success: boolean; error?: string; product?: Product } {
    const currentPharmacy = this.getCurrentPharmacy();
    const user = this.getCurrentUser();
    if (!currentPharmacy || !user) {
      return { success: false, error: 'يجب تسجيل الدخول كصيدلية لإضافة عرض' };
    }
    if (user.role === 'warehouse') {
      return { success: false, error: 'حساب المخزن لا يضيف عروض صيدليات.' };
    }
    if (currentPharmacy.status !== 'active') {
      return { success: false, error: 'يجب اعتماد الصيدلية وتفعيلها قبل نشر العروض.' };
    }
    if (!offerData.name?.trim() || Number(offerData.sellingPrice) <= 0 || Number(offerData.quantity) < 0) {
      return { success: false, error: 'يرجى إدخال اسم الصنف وسعر وكمية صالحة.' };
    }

    const productId = generateUniqueId('prod');
    const newProduct: Product = {
      ...offerData,
      name: offerData.name.trim(),
      quantity: Math.floor(Number(offerData.quantity)),
      sellingPrice: Math.round(Number(offerData.sellingPrice) * 100) / 100,
      productId,
      sellerPharmacyId: currentPharmacy.pharmacyId,
      sellerPharmacyName: currentPharmacy.name,
      sellerGovernorate: currentPharmacy.governorate,
      sellerArea: currentPharmacy.area,
      sellerLat: currentPharmacy.latitude,
      sellerLng: currentPharmacy.longitude,
      status: Number(offerData.quantity) > 0 ? 'available' : 'sold_out',
      createdAt: new Date().toISOString(),
    };

    this.products.unshift(newProduct);
    this.bumpSlice('products');
    this.persistToCloud('products', productId, newProduct);
    this.notify();
    return { success: true, product: newProduct };
  }

  public updateOffer(productId: string, updates: Partial<Product>): boolean {
    const actor = this.getCurrentUser();
    const index = this.products.findIndex(p => p.productId === productId);
    if (index === -1 || !actor) return false;

    const existing = this.products[index];
    const isAdmin = actor.role === 'admin';
    const isSellerOwner = actor.role === 'pharmacy' && actor.pharmacyId === existing.sellerPharmacyId;
    if (!isAdmin && !isSellerOwner) return false;

    if (updates.sellingPrice !== undefined && Number(updates.sellingPrice) <= 0) return false;
    if (updates.quantity !== undefined && Number(updates.quantity) < 0) return false;

    this.products[index] = { ...existing, ...updates };
    this.bumpSlice('products');
    this.persistToCloud('products', productId, this.products[index]);
    this.notify();
    return true;
  }

  public async deleteOffer(productId: string): Promise<boolean> {
    const actor = this.getCurrentUser();
    const existing = this.products.find(p => p.productId === productId);
    if (!actor || !existing) return false;

    const isAdmin = actor.role === 'admin';
    const isSellerOwner = actor.role === 'pharmacy' && actor.pharmacyId === existing.sellerPharmacyId;
    if (!isAdmin && !isSellerOwner) return false;

    this.deletedProductIds.add(productId);
    this.products = this.products.filter(p => p.productId !== productId);
    this.bumpSlice('products');
    this.notify();

    if (this.isFirebaseConnected) {
      (async () => {
        try {
          await ensureFirebaseAuth();
          await deleteDoc(doc(db, 'products', productId)).catch(() => {});
        } catch (e) {
          handleFirestoreError(e, OperationType.DELETE, `products/${productId}`, true);
        }
      })();
    }
    return true;
  }

  public toggleOfferStatus(productId: string): boolean {
    const product = this.products.find(p => p.productId === productId);
    if (!product) return false;
    const newStatus = product.status === 'available' ? 'paused' : 'available';
    return this.updateOffer(productId, { status: newStatus });
  }

  // --- Pharmacies (Admin) ---
  public getPharmacies(): Pharmacy[] {
    return [...this.pharmacies];
  }

  public getPendingPharmacies(): Pharmacy[] {
    return this.pharmacies.filter(p => p.status === 'pending');
  }

  public getPharmacyById(pharmacyId: string): Pharmacy | undefined {
    return this.pharmacies.find(p => p.pharmacyId === pharmacyId);
  }

  public approvePharmacy(pharmacyId: string): boolean {
    if (this.getCurrentUser()?.role !== 'admin') return false;
    const pharmacy = this.pharmacies.find(p => p.pharmacyId === pharmacyId);
    if (!pharmacy) return false;

    const now = new Date().toISOString();
    pharmacy.status = 'active';
    pharmacy.reviewedAt = now;
    pharmacy.rejectionReason = undefined;

    this.users.forEach(u => {
      if (u.pharmacyId === pharmacyId) {
        u.status = 'active';
        u.rejectionReason = undefined;
        this.persistToCloud('users', u.userId, u);
      }
    });

    this.bumpSlice(['pharmacies', 'users']);
    this.persistToCloud('pharmacies', pharmacyId, pharmacy);
    this.notify();
    return true;
  }

  public rejectPharmacy(pharmacyId: string, reason?: string): boolean {
    if (this.getCurrentUser()?.role !== 'admin') return false;
    const pharmacy = this.pharmacies.find(p => p.pharmacyId === pharmacyId);
    if (!pharmacy) return false;

    const now = new Date().toISOString();
    pharmacy.status = 'rejected';
    pharmacy.reviewedAt = now;
    pharmacy.rejectionReason = reason?.trim() || 'لم يتم استيفاء شروط التسجيل والترخيص';

    this.users.forEach(u => {
      if (u.pharmacyId === pharmacyId) {
        u.status = 'rejected';
        u.rejectionReason = pharmacy.rejectionReason;
        this.persistToCloud('users', u.userId, u);
      }
    });

    this.bumpSlice(['pharmacies', 'users']);
    this.persistToCloud('pharmacies', pharmacyId, pharmacy);
    this.notify();
    return true;
  }

  public togglePharmacyStatus(pharmacyId: string): boolean {
    if (this.getCurrentUser()?.role !== 'admin') return false;
    const pharmacy = this.pharmacies.find(p => p.pharmacyId === pharmacyId);
    if (!pharmacy) return false;

    const newStatus = pharmacy.status === 'active' ? 'disabled' : 'active';
    pharmacy.status = newStatus;

    this.users.forEach(u => {
      if (u.pharmacyId === pharmacyId) {
        u.status = newStatus;
        this.persistToCloud('users', u.userId, u);
      }
    });

    this.bumpSlice(['pharmacies', 'users']);
    this.persistToCloud('pharmacies', pharmacyId, pharmacy);
    this.notify();
    return true;
  }

  public async deletePharmacy(pharmacyId: string): Promise<boolean> {
    if (this.getCurrentUser()?.role !== 'admin') return false;
    const linkedUsers = this.users.filter(u => u.pharmacyId === pharmacyId);
    const linkedProducts = this.products.filter(p => p.sellerPharmacyId === pharmacyId);

    this.deletedPharmacyIds.add(pharmacyId);
    for (const p of linkedProducts) {
      this.deletedProductIds.add(p.productId);
    }
    this.pharmacies = this.pharmacies.filter(p => p.pharmacyId !== pharmacyId);
    this.users = this.users.filter(u => u.pharmacyId !== pharmacyId);
    this.products = this.products.filter(p => p.sellerPharmacyId !== pharmacyId);
    this.bumpSlice(['pharmacies', 'users', 'products']);
    this.notify();

    if (this.isFirebaseConnected) {
      (async () => {
        try {
          await ensureFirebaseAuth();
          await deleteDoc(doc(db, 'pharmacies', pharmacyId)).catch(() => {});
          for (const u of linkedUsers) {
            await deleteDoc(doc(db, 'users', u.userId)).catch(() => {});
          }
          for (const p of linkedProducts) {
            await deleteDoc(doc(db, 'products', p.productId)).catch(() => {});
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `pharmacies/${pharmacyId}`, true);
        }
      })();
    }
    return true;
  }

  public async clearAllPharmacies(): Promise<void> {
    if (this.getCurrentUser()?.role !== 'admin') return;
    const ids = this.pharmacies.map(p => p.pharmacyId);
    for (const id of ids) {
      await this.deletePharmacy(id);
    }
  }

  // --- Cosmetics Marketplace (Admin Managed) ---
  public getCosmetics(): CosmeticProduct[] {
    return [...this.cosmetics];
  }

  public getCosmeticById(id: string): CosmeticProduct | undefined {
    return this.cosmetics.find(c => c.id === id);
  }

  public addCosmeticProduct(item: Omit<CosmeticProduct, 'id' | 'createdAt'>): CosmeticProduct {
    if (this.getCurrentUser()?.role !== 'admin') {
      throw new Error('إضافة مستحضرات التجميل مخصصة لمدير المنصة فقط');
    }
    const newProduct: CosmeticProduct = {
      ...item,
      id: generateUniqueId('cosm'),
      createdAt: new Date().toISOString()
    };
    this.cosmetics.unshift(newProduct);
    this.bumpSlice('cosmetics');
    this.persistAll();
    this.persistToCloud('cosmetics', newProduct.id, newProduct);
    this.notify();
    return newProduct;
  }

  public updateCosmeticProduct(id: string, updates: Partial<CosmeticProduct>): boolean {
    if (this.getCurrentUser()?.role !== 'admin') return false;
    const idx = this.cosmetics.findIndex(c => c.id === id);
    if (idx === -1) return false;
    this.cosmetics[idx] = { ...this.cosmetics[idx], ...updates };
    this.bumpSlice('cosmetics');
    this.persistAll();
    this.persistToCloud('cosmetics', id, this.cosmetics[idx]);
    this.notify();
    return true;
  }

  public deleteCosmeticProduct(id: string): boolean {
    if (this.getCurrentUser()?.role !== 'admin') return false;
    const prevLen = this.cosmetics.length;
    this.cosmetics = this.cosmetics.filter(c => c.id !== id);
    if (this.cosmetics.length !== prevLen) {
      this.bumpSlice('cosmetics');
      this.persistAll();
      this.notify();

      if (this.isFirebaseConnected) {
        (async () => {
          try {
            await ensureFirebaseAuth();
            await deleteDoc(doc(db, 'cosmetics', id)).catch(() => {});
          } catch (err) {
            handleFirestoreError(err, OperationType.DELETE, `cosmetics/${id}`, true);
          }
        })();
      }
      return true;
    }
    return false;
  }

  public createCosmeticsOrder(params: {
    buyerId: string;
    buyerName: string;
    buyerPhone: string;
    buyerAddress: string;
    buyerRole: 'pharmacy' | 'warehouse';
    items: { product: CosmeticProduct; quantity: number }[];
    notes?: string;
  }): { success: boolean; order?: Order; error?: string } {
    const actor = this.getCurrentUser();
    if (!actor || actor.status !== 'active') {
      return { success: false, error: 'يجب تسجيل الدخول بحساب مفعل لإتمام الطلب' };
    }
    if (actor.role === 'warehouse' || params.buyerRole === 'warehouse') {
      return { success: false, error: 'سوق الكوزماتكس مخصص لحسابات الصيدليات فقط' };
    }
    if (!params.items || params.items.length === 0) {
      return { success: false, error: 'سلة الكوزماتكس فارغة' };
    }

    const orderItems: OrderItem[] = [];
    for (const it of params.items) {
      const qty = Math.floor(Number(it.quantity));
      if (!Number.isFinite(qty) || qty <= 0) {
        return { success: false, error: 'يرجى تحديد كمية صحيحة أكبر من صفر' };
      }
      const liveCosmetic = this.getCosmeticById(it.product?.id || '');
      if (!liveCosmetic || liveCosmetic.status !== 'available' || liveCosmetic.quantity < qty) {
        return {
          success: false,
          error: liveCosmetic
            ? `الكمية المطلوبة من (${liveCosmetic.name}) تتجاوز الرصيد المتاح (${liveCosmetic.quantity})`
            : 'أحد الأصناف المختارة غير متاح حالياً'
        };
      }
      const unitPrice = Math.max(0, Number(liveCosmetic.netPrice || liveCosmetic.sellingPrice) || 0);
      const totalPrice = Math.round(unitPrice * qty * 100) / 100;
      orderItems.push({
        productId: liveCosmetic.id,
        name: `${liveCosmetic.name} (${liveCosmetic.brand})`,
        companyName: liveCosmetic.brand,
        unit: 'عبوة',
        quantity: qty,
        unitPrice,
        discount: liveCosmetic.discount,
        totalPrice,
        imageUrl: liveCosmetic.imageUrl,
      });
    }

    // Deduct stock atomically after validation
    for (const oi of orderItems) {
      const idx = this.cosmetics.findIndex(c => c.id === oi.productId);
      if (idx !== -1) {
        const nextQty = Math.max(0, this.cosmetics[idx].quantity - oi.quantity);
        this.cosmetics[idx] = {
          ...this.cosmetics[idx],
          quantity: nextQty,
          status: nextQty === 0 ? 'out_of_stock' : this.cosmetics[idx].status,
        };
        this.persistToCloud('cosmetics', oi.productId, this.cosmetics[idx]);
      }
    }

    const orderId = generateUniqueId('ORD-COSM');
    const subtotal = Math.round(orderItems.reduce((acc, it) => acc + it.totalPrice, 0) * 100) / 100;
    const total = subtotal;
    const now = new Date().toISOString();

    const newOrder: Order = {
      orderId,
      buyerPharmacyId: params.buyerId,
      buyerPharmacyName: params.buyerName,
      buyerPhone: params.buyerPhone,
      buyerAddress: params.buyerAddress,
      sellerPharmacyId: 'platform-admin',
      sellerPharmacyName: 'إدارة المنصة - قسم مستحضرات التجميل',
      sellerPhone: '01000000000',
      items: orderItems,
      subtotal,
      netTotal: total,
      deliveryFee: 0,
      total,
      status: 'pending',
      statusHistory: [
        { status: 'pending', changedAt: now, changedBy: params.buyerName, note: 'طلب كوزماتكس معتمد' }
      ],
      deliveryMethod: 'delivery_by_platform',
      deliveryNotes: params.notes || 'طلب كوزماتكس معتمد من الإدارة',
      createdAt: now
    };

    this.orders.unshift(newOrder);
    this.bumpSlice(['orders', 'cosmetics']);
    this.persistToCloud('orders', orderId, newOrder);
    this.persistAll();
    this.notify();
    return { success: true, order: newOrder };
  }

  public createManualWarehouseInvoice(params: {
    warehouseId: string;
    buyerPharmacyName: string;
    buyerPhone: string;
    buyerAddress?: string;
    invoiceNumber?: string;
    items: {
      productId?: string;
      productCode?: string;
      name: string;
      companyName?: string;
      unit?: string;
      quantity: number;
      unitPrice: number;
      discount?: number;
      totalPrice: number;
    }[];
    notes?: string;
  }): { success: boolean; order?: Order; error?: string } {
    const actor = this.getCurrentUser();
    if (!actor || (actor.role !== 'admin' && !(actor.role === 'warehouse' && actor.warehouseId === params.warehouseId))) {
      return { success: false, error: 'غير مصرح لك بإصدار فواتير لهذا المستودع' };
    }
    if (!params.items || params.items.length === 0) {
      return { success: false, error: 'يجب إضافة صنف واحد على الأقل في الفاتورة' };
    }
    if (!params.buyerPharmacyName?.trim()) {
      return { success: false, error: 'يرجى إدخال اسم الصيدلية المشترية' };
    }

    const wh = this.getWarehouseById(params.warehouseId);
    if (!wh) {
      return { success: false, error: 'المستودع غير موجود أو غير معرف' };
    }

    for (const it of params.items) {
      if (!it.name?.trim() || Number(it.quantity) <= 0 || Number(it.unitPrice) <= 0) {
        return { success: false, error: 'تأكد من صحة الأسماء والكميات والأسعار لجميع الأصناف (أكبر من صفر)' };
      }
    }

    const orderId = generateUniqueId('ORD-MAN');
    const invoiceNum = params.invoiceNumber?.trim() || `INV-MAN-${Date.now().toString().slice(-5)}`;
    const now = new Date().toISOString();

    const orderItems: OrderItem[] = params.items.map(it => {
      const qty = Math.max(1, Math.floor(Number(it.quantity)));
      const unitPrice = Math.max(0, Number(it.unitPrice));
      const disc = Math.min(100, Math.max(0, Number(it.discount) || 0));
      const computedTotal = it.totalPrice > 0
        ? Math.round(Number(it.totalPrice) * 100) / 100
        : Math.round(unitPrice * qty * (1 - disc / 100) * 100) / 100;
      return {
        productId: it.productId || 'prd-' + Math.random().toString(36).slice(2, 7),
        productCode: it.productCode || 'MAN-' + Math.random().toString(36).slice(2, 6).toUpperCase(),
        name: it.name.trim(),
        companyName: it.companyName?.trim() || 'شركة أدوية',
        unit: it.unit || 'علبة',
        quantity: qty,
        unitPrice,
        discount: disc,
        totalPrice: computedTotal,
      };
    });

    const subtotal = Math.round(orderItems.reduce((acc, it) => acc + (it.unitPrice * it.quantity), 0) * 100) / 100;
    const total = Math.round(orderItems.reduce((acc, it) => acc + it.totalPrice, 0) * 100) / 100;

    const newOrder: Order = {
      orderId,
      warehouseId: wh.id,
      warehouseName: wh.name,
      sellerPharmacyId: wh.id,
      sellerPharmacyName: wh.name,
      sellerPhone: wh.phone,
      sellerAddress: wh.address,
      sellerGovernorate: wh.governorate,
      sellerArea: wh.area,
      buyerPharmacyId: generateUniqueId('pharm-manual'),
      buyerPharmacyName: params.buyerPharmacyName.trim(),
      buyerPhone: params.buyerPhone.trim(),
      buyerAddress: params.buyerAddress?.trim() || 'العنوان المسجل',
      items: orderItems,
      subtotal,
      discount: Math.max(0, Math.round((subtotal - total) * 100) / 100),
      netTotal: total,
      deliveryFee: 0,
      total,
      status: 'pending',
      statusHistory: [
        { status: 'pending', changedAt: now, changedBy: wh.name, note: `فاتورة يدوية رقم ${invoiceNum}` }
      ],
      invoiceNumber: invoiceNum,
      invoiceDate: now,
      deliveryNotes: params.notes?.trim() || 'فاتورة يدوية مباشرة من المستودع',
      createdAt: now,
    };

    // Deduct stock from warehouse if item exists
    for (const it of orderItems) {
      const p = this.warehouseProducts.find(wp => wp.warehouseId === wh.id && (wp.id === it.productId || wp.productCode === it.productCode || wp.name === it.name));
      if (p) {
        p.quantity = Math.max(0, p.quantity - it.quantity);
        if (p.quantity === 0) p.status = 'out_of_stock';
      }
    }

    this.orders.unshift(newOrder);
    this.bumpSlice(['orders', 'warehouses']);
    this.persistToCloud('orders', orderId, newOrder);
    this.persistAll();
    this.notify();
    return { success: true, order: newOrder };
  }

  public deleteProduct(productId: string): boolean {
    if (this.getCurrentUser()?.role !== 'admin') return false;
    let deleted = false;
    const pIdx = this.products.findIndex(p => p.productId === productId);
    if (pIdx !== -1) {
      this.products.splice(pIdx, 1);
      this.deletedProductIds.add(productId);
      this.bumpSlice('products');
      deleted = true;
      (async () => {
        try {
          await ensureFirebaseAuth();
          await deleteDoc(doc(db, 'products', productId)).catch(() => {});
        } catch {}
      })();
    }
    const whIdx = this.warehouseProducts.findIndex(p => p.id === productId || p.productCode === productId);
    if (whIdx !== -1) {
      this.warehouseProducts.splice(whIdx, 1);
      this.bumpSlice('warehouses');
      deleted = true;
    }
    const cosIdx = this.cosmetics.findIndex(c => c.id === productId);
    if (cosIdx !== -1) {
      this.cosmetics.splice(cosIdx, 1);
      this.bumpSlice('cosmetics');
      deleted = true;
      (async () => {
        try {
          await ensureFirebaseAuth();
          await deleteDoc(doc(db, 'cosmetics', productId)).catch(() => {});
        } catch {}
      })();
    }

    if (deleted) {
      this.persistAll();
      this.notify();
    }
    return deleted;
  }

  // --- Periodic Automated Database Cleanup (Throttled + Distributed Lock) ---
  public async runPeriodicCleanupIfDue(): Promise<CleanupSummary | null> {
    if (!this.isFirebaseConnected) return null;

    // 1. Fast client-local check cooldown to avoid reading system_maintenance on every page load
    try {
      const lastCheck = Number(localStorage.getItem(STORAGE_KEYS.CLEANUP_LAST_CHECK) || '0');
      if (Date.now() - lastCheck < CLEANUP_CHECK_COOLDOWN_MS) {
        return null;
      }
      localStorage.setItem(STORAGE_KEYS.CLEANUP_LAST_CHECK, String(Date.now()));
    } catch {}

    try {
      await ensureFirebaseAuth();
      const metaRef = doc(db, 'system_maintenance', 'cleanup_meta');
      const snap = await getDoc(metaRef).catch(() => null);
      if (snap && snap.exists()) {
        const data = snap.data() as any;
        const lastRunMs = data?.lastRunAt ? new Date(data.lastRunAt).getTime() : 0;
        const lockUntil = Number(data?.lockUntil || 0);
        if (lockUntil > Date.now()) {
          return null; // Another client is currently cleaning
        }
        const currentUser = this.getCurrentUser();
        const interval = currentUser?.role === 'admin' ? CLEANUP_INTERVAL_MS : CLEANUP_INTERVAL_MS * 2;
        if (Date.now() - lastRunMs < interval) {
          this.lastCleanupSummary = {
            lastRunAt: data.lastRunAt,
            lastTriggeredBy: data.lastTriggeredBy,
            deletedProducts: Number(data.deletedProducts || 0),
            deletedOrders: Number(data.deletedOrders || 0),
            deletedOrderGroups: Number(data.deletedOrderGroups || 0),
            deletedSyncLogs: Number(data.deletedSyncLogs || 0),
            deletedCarts: Number(data.deletedCarts || 0),
            totalDeleted: Number(data.totalDeleted || 0),
          };
          try {
            localStorage.setItem(STORAGE_KEYS.CLEANUP_META, JSON.stringify(this.lastCleanupSummary));
          } catch {}
          return null;
        }
      }
      return await this.runPeriodicCleanupNow('auto_scheduler');
    } catch {
      return null;
    }
  }

  public async runPeriodicCleanupNow(triggeredBy?: string): Promise<CleanupSummary> {
    if (this.cleanupPromise) {
      const res = await this.cleanupPromise;
      if (res) return res;
    }

    const task = (async (): Promise<CleanupSummary> => {
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const productCutoffMs = nowMs - SOLD_OUT_PRODUCT_TTL_DAYS * 24 * 60 * 60 * 1000;
      const orderCutoffMs = nowMs - TERMINAL_ORDER_TTL_DAYS * 24 * 60 * 60 * 1000;
      const syncLogCutoffIso = new Date(nowMs - SYNC_LOG_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
      const syncLogCutoffMs = new Date(syncLogCutoffIso).getTime();
      const cartCutoffMs = nowMs - STALE_CART_TTL_DAYS * 24 * 60 * 60 * 1000;

      let deletedProducts = 0;
      let deletedOrders = 0;
      let deletedOrderGroups = 0;
      let deletedSyncLogs = 0;
      let deletedCarts = 0;
      let budget = MAX_CLEANUP_DELETES_PER_RUN;

      const metaRef = doc(db, 'system_maintenance', 'cleanup_meta');

      if (this.isFirebaseConnected) {
        try {
          await ensureFirebaseAuth();
          // Acquire distributed short lock (60s)
          await setDoc(metaRef, { lockUntil: nowMs + 60_000 }, { merge: true }).catch(() => {});

        const refsToDelete: { ref: any; kind: 'product' | 'order' | 'orderGroup' | 'syncLog' | 'cart'; id: string }[] = [];

        // 1. Deleted or aged sold-out products (> 7 days)
        if (budget > 0) {
          const prodSnap = await getDocs(query(collection(db, 'products'), limit(250))).catch(() => null);
          if (prodSnap) {
            for (const d of prodSnap.docs) {
              if (budget <= 0) break;
              const p = d.data() as Product;
              const createdMs = p.createdAt ? new Date(p.createdAt).getTime() : nowMs;
              const isDeletedStatus = p.status === 'deleted';
              const isAgedSoldOut = (p.status === 'sold_out' || (typeof p.quantity === 'number' && p.quantity <= 0)) && createdMs < productCutoffMs;
              if (isDeletedStatus || isAgedSoldOut) {
                refsToDelete.push({ ref: d.ref, kind: 'product', id: p.productId || d.id });
                budget--;
              }
            }
          }
        }

        // 2. Old terminal orders (> 30 days)
        const terminalStatuses = new Set(['delivered', 'completed', 'rejected', 'cancelled', 'error']);
        if (budget > 0) {
          const ordSnap = await getDocs(query(collection(db, 'orders'), limit(250))).catch(() => null);
          if (ordSnap) {
            for (const d of ordSnap.docs) {
              if (budget <= 0) break;
              const o = d.data() as Order;
              const createdMs = o.createdAt ? new Date(o.createdAt).getTime() : nowMs;
              if ((o as any).status === 'deleted' || (terminalStatuses.has(o.status) && createdMs < orderCutoffMs)) {
                refsToDelete.push({ ref: d.ref, kind: 'order', id: o.orderId || d.id });
                budget--;
              }
            }
          }
        }

        // 3. Old orderGroups (> 30 days)
        if (budget > 0) {
          const ogSnap = await getDocs(query(collection(db, 'orderGroups'), limit(120))).catch(() => null);
          if (ogSnap) {
            for (const d of ogSnap.docs) {
              if (budget <= 0) break;
              const og = d.data() as OrderGroup;
              const createdMs = og.createdAt ? new Date(og.createdAt).getTime() : nowMs;
              if (createdMs < orderCutoffMs) {
                refsToDelete.push({ ref: d.ref, kind: 'orderGroup', id: d.id });
                budget--;
              }
            }
          }
        }

        // 4. Old syncLogs (> 7 days)
        if (budget > 0) {
          const logSnap = await getDocs(query(collection(db, 'syncLogs'), limit(120))).catch(() => null);
          if (logSnap) {
            for (const d of logSnap.docs) {
              if (budget <= 0) break;
              const l = d.data() as any;
              const startedMs = l?.startedAt ? new Date(l.startedAt).getTime() : nowMs;
              if (startedMs < syncLogCutoffMs) {
                refsToDelete.push({ ref: d.ref, kind: 'syncLog', id: d.id });
                budget--;
              }
            }
          }
        }

        // 5. Empty or stale cloud carts (> 14 days)
        if (budget > 0) {
          const cartSnap = await getDocs(query(collection(db, 'carts'), limit(100))).catch(() => null);
          if (cartSnap) {
            for (const d of cartSnap.docs) {
              if (budget <= 0) break;
              const c = d.data() as any;
              const items = Array.isArray(c?.items) ? c.items : [];
              const updatedMs = c?.updatedAt ? new Date(c.updatedAt).getTime() : 0;
              if (items.length === 0 || (updatedMs > 0 && updatedMs < cartCutoffMs)) {
                refsToDelete.push({ ref: d.ref, kind: 'cart', id: d.id });
                budget--;
              }
            }
          }
        }

        // Execute batched Firestore deletions in chunks of 100
        for (let i = 0; i < refsToDelete.length; i += 100) {
          const chunk = refsToDelete.slice(i, i + 100);
          const batch = writeBatch(db);
          for (const item of chunk) {
            batch.delete(item.ref);
            if (item.kind === 'product') {
              deletedProducts++;
              this.deletedProductIds.add(item.id);
              this.products = this.products.filter(p => p.productId !== item.id);
            } else if (item.kind === 'order') {
              deletedOrders++;
              this.deletedOrderIds.add(item.id);
              this.orders = this.orders.filter(o => o.orderId !== item.id);
            } else if (item.kind === 'orderGroup') {
              deletedOrderGroups++;
              this.orderGroups = this.orderGroups.filter(og => og.purchaseGroupId !== item.id);
            } else if (item.kind === 'syncLog') {
              deletedSyncLogs++;
            } else if (item.kind === 'cart') {
              deletedCarts++;
            }
          }
          await batch.commit().catch(() => {});
        }
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, 'system_maintenance/cleanup', true);
        }
      }

      // Also prune local in-memory old records & Orga gateway logs
      deletedSyncLogs += orgaGateway.pruneOldSyncLogs(syncLogCutoffIso);
      const beforeLocalProds = this.products.length;
      this.products = this.products.filter(p => {
        if (p.status === 'deleted') return false;
        const createdMs = p.createdAt ? new Date(p.createdAt).getTime() : nowMs;
        if ((p.status === 'sold_out' || p.quantity <= 0) && createdMs < productCutoffMs) return false;
        return true;
      });
      if (this.products.length !== beforeLocalProds) {
        this.bumpSlice('products');
      }

      const terminalSet = new Set(['delivered', 'completed', 'rejected', 'cancelled', 'error']);
      const beforeLocalOrds = this.orders.length;
      this.orders = this.orders.filter(o => {
        const createdMs = o.createdAt ? new Date(o.createdAt).getTime() : nowMs;
        return !(terminalSet.has(o.status) && createdMs < orderCutoffMs);
      });
      if (this.orders.length !== beforeLocalOrds) {
        this.bumpSlice('orders');
      }

      const totalDeleted =
        deletedProducts + deletedOrders + deletedOrderGroups + deletedSyncLogs + deletedCarts;

      const summary: CleanupSummary = {
        lastRunAt: nowIso,
        lastTriggeredBy: triggeredBy || this.getCurrentUser()?.name || 'admin',
        deletedProducts,
        deletedOrders,
        deletedOrderGroups,
        deletedSyncLogs,
        deletedCarts,
        totalDeleted,
      };

      this.lastCleanupSummary = summary;
      try {
        localStorage.setItem(STORAGE_KEYS.CLEANUP_META, JSON.stringify(summary));
        localStorage.setItem(STORAGE_KEYS.CLEANUP_LAST_CHECK, String(nowMs));
      } catch {}

      if (this.isFirebaseConnected) {
        await setDoc(metaRef, { ...summary, lockUntil: 0 }, { merge: true }).catch(() => {});
      }
      this.persistAll();
      this.notify();
      return summary;
    })();

    this.cleanupPromise = task;
    try {
      return await task;
    } finally {
      this.cleanupPromise = null;
    }
  }

  public async resetAndWipeDatabase(): Promise<{ success: boolean; clearedPharmacies: number; clearedOrders: number; clearedProducts: number }> {
    if (this.getCurrentUser()?.role !== 'admin') {
      return { success: false, clearedPharmacies: 0, clearedOrders: 0, clearedProducts: 0 };
    }
    const clearedPharmacies = this.pharmacies.length;
    const clearedOrders = this.orders.length;
    const clearedProducts = this.products.length;

    await this.clearAllPharmacies();
    await this.clearOrders('all');

    try {
      localStorage.removeItem(STORAGE_KEYS.CARTS);
      localStorage.removeItem(STORAGE_KEYS.ORDERS);
      localStorage.removeItem(STORAGE_KEYS.ORDER_GROUPS);
      localStorage.removeItem(STORAGE_KEYS.PRODUCTS);
      localStorage.removeItem(STORAGE_KEYS.PHARMACIES);
      localStorage.removeItem(STORAGE_KEYS.COSMETICS);
    } catch {}

    this.carts = {};
    this.orders = [];
    this.orderGroups = [];
    this.products = [];
    this.cosmetics = [...INITIAL_COSMETICS];
    this.pharmacies = [];
    this.warehouses = [...INITIAL_WAREHOUSES];
    this.users = [{ ...INITIAL_USERS[0] }];
    this.currentUserId = 'user-admin';
    this.bumpSlice(['users', 'pharmacies', 'warehouses', 'products', 'cosmetics', 'orders', 'cart']);

    this.persistAll();
    this.syncSubscriptionsForCurrentUser();
    this.notify();

    return {
      success: true,
      clearedPharmacies,
      clearedOrders,
      clearedProducts,
    };
  }

  public resetToSeedData() {
    if (this.getCurrentUser()?.role !== 'admin') return;
    this.users = [...INITIAL_USERS];
    this.pharmacies = [...INITIAL_PHARMACIES];
    this.warehouses = [...INITIAL_WAREHOUSES];
    this.products = [...INITIAL_PRODUCTS];
    this.cosmetics = [...INITIAL_COSMETICS];
    this.orders = [...INITIAL_ORDERS];
    this.orderGroups = [];
    this.carts = {};
    this.currentUserId = 'user-admin';
    this.bumpSlice(['users', 'pharmacies', 'warehouses', 'products', 'cosmetics', 'orders', 'cart']);
    this.refreshWarehouseProductsFromOrga();
    this.persistAll();
    this.syncSubscriptionsForCurrentUser();
    this.notify();
  }
}

export const store = new MarketplaceStore();
