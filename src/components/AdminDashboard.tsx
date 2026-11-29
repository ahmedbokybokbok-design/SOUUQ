import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  Users, 
  Package, 
  Clock, 
  CheckCircle2, 
  TrendingUp, 
  Phone, 
  MessageSquare, 
  Truck, 
  XCircle, 
  Building2, 
  AlertCircle,
  AlertTriangle,
  MapPin,
  ExternalLink,
  RotateCcw,
  Check,
  ChevronDown,
  UserCheck,
  UserX,
  X,
  FileText,
  Trash2,
  Database,
  RefreshCw,
  LogOut,
  Sparkles,
  Plus,
  Edit2,
  KeyRound,
  Server,
  Activity,
  Download,
  Upload,
  Lock
} from 'lucide-react';
import { Order, Pharmacy, Product, OrderStatus, DeliveryMethod, Warehouse, CosmeticProduct, AccountStatus, CleanupSummary } from '../types';
import { formatDistanceKm, assessDistance } from '../utils/distance';
import { orgaGateway } from '../services/orgaIntegration/orgaGatewayService';
import { store } from '../services/marketplaceStore';

interface AdminDashboardProps {
  orders: Order[];
  pharmacies: Pharmacy[];
  products: Product[];
  warehouses?: Warehouse[];
  onUpdateOrderStatus: (
    orderId: string, 
    newStatus: OrderStatus, 
    details?: {
      deliveryMethod?: DeliveryMethod;
      shippingCompany?: string;
      trackingNumber?: string;
      deliveryNotes?: string;
    }
  ) => boolean;
  onTogglePharmacyStatus: (pharmacyId: string) => boolean;
  onApprovePharmacy: (pharmacyId: string) => boolean;
  onRejectPharmacy: (pharmacyId: string, reason?: string) => boolean;
  onDeletePharmacy?: (pharmacyId: string) => Promise<boolean> | boolean;
  onClearAllPharmacies?: () => Promise<void> | void;
  onDeleteOrder?: (orderId: string, restoreStock?: boolean) => Promise<boolean> | boolean;
  onClearOrders?: (filterType: 'all' | 'delivered_or_rejected' | 'pending') => Promise<{ count: number }> | { count: number };
  onResetAndWipeDatabase?: () => Promise<{ success: boolean; clearedPharmacies: number; clearedOrders: number; clearedProducts: number }> | void;
  onToggleOfferStatus: (productId: string) => boolean;
  onDeleteProduct?: (productId: string) => boolean;
  onToggleWarehouseStatus?: (warehouseId: string) => boolean;
  onApproveWarehouse?: (warehouseId: string) => boolean;
  onRejectWarehouse?: (warehouseId: string, reason?: string) => boolean;
  onDeleteWarehouse?: (warehouseId: string) => boolean;
  onAddWarehouse?: (data: {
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
  }) => { success: boolean; error?: string };
  onUpdateWarehouse?: (
    id: string, 
    updates: Partial<Warehouse> & { managerName?: string; password?: string }
  ) => boolean;
  onSyncWarehouse?: (warehouseId: string) => Promise<void>;
  onOpenWarehouseDashboard?: (warehouseId: string) => void;
  onResetSeedData: () => void;
  onCloseAdmin: () => void;
  onLogout?: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  orders,
  pharmacies,
  products,
  warehouses = [],
  onUpdateOrderStatus,
  onTogglePharmacyStatus,
  onApprovePharmacy,
  onRejectPharmacy,
  onDeletePharmacy,
  onClearAllPharmacies,
  onDeleteOrder,
  onClearOrders,
  onResetAndWipeDatabase,
  onToggleOfferStatus,
  onDeleteProduct,
  onToggleWarehouseStatus,
  onApproveWarehouse,
  onRejectWarehouse,
  onDeleteWarehouse,
  onAddWarehouse,
  onUpdateWarehouse,
  onSyncWarehouse,
  onOpenWarehouseDashboard,
  onResetSeedData,
  onCloseAdmin,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<'orders' | 'pending' | 'pharmacies' | 'offers' | 'warehouses' | 'cosmetics' | 'system'>('orders');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [selectedOrderForDelivery, setSelectedOrderForDelivery] = useState<Order | null>(null);

  // Warehouse Management State
  const [showAddWarehouseModal, setShowAddWarehouseModal] = useState(false);
  const [editingWarehouse, setEditingWarehouse] = useState<Warehouse | null>(null);

  // Cosmetics & Periodic Cleanup State
  const [cosmetics, setCosmetics] = useState<CosmeticProduct[]>(() => store.getCosmetics());
  const [editingCosmetic, setEditingCosmetic] = useState<CosmeticProduct | null>(null);
  const [confirmDeleteCosmetic, setConfirmDeleteCosmetic] = useState<CosmeticProduct | null>(null);
  const [showAddCosmeticModal, setShowAddCosmeticModal] = useState(false);
  const [cleanupSummary, setCleanupSummary] = useState<CleanupSummary | null>(() => store.getLastCleanupSummary());
  const [isRunningCleanup, setIsRunningCleanup] = useState(false);
  const [cleanupFeedback, setCleanupFeedback] = useState<string | null>(null);

  // System Health & Backup Validation State
  const [backupFeedback, setBackupFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [adminNewPassword, setAdminNewPassword] = useState('');
  const [adminPasswordFeedback, setAdminPasswordFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isSavingAdminPass, setIsSavingAdminPass] = useState(false);
  const [healthTick, setHealthTick] = useState(0);

  useEffect(() => {
    const unsub = store.subscribe(() => {
      setCosmetics(store.getCosmetics());
      setCleanupSummary(store.getLastCleanupSummary());
      setHealthTick(t => t + 1);
    });
    return unsub;
  }, []);

  const handleRunPeriodicCleanup = async () => {
    if (isRunningCleanup) return;
    setIsRunningCleanup(true);
    setCleanupFeedback(null);
    try {
      const summary = await store.runPeriodicCleanupNow('admin_manual');
      setCleanupSummary(summary);
      if (summary.totalDeleted > 0) {
        setCleanupFeedback(`تم تنظيف ${summary.totalDeleted} سجل قديم/منتهي بنجاح وتخفيف الحمل على قاعدة البيانات.`);
      } else {
        setCleanupFeedback('قاعدة البيانات نظيفة بالفعل ولا توجد سجلات منتهية مستحقة للحذف الآن.');
      }
    } catch {
      setCleanupFeedback('تعذر إتمام التنظيف الدوري حالياً، يرجى المحاولة مرة أخرى.');
    } finally {
      setIsRunningCleanup(false);
    }
  };

  // Pharmacy Rejection & Password Modal State
  const [rejectionModalPharmacy, setRejectionModalPharmacy] = useState<Pharmacy | null>(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [passwordModalPharmacy, setPasswordModalPharmacy] = useState<Pharmacy | null>(null);
  const [pharmacyPasswordInput, setPharmacyPasswordInput] = useState('');
  const [pharmacyPasswordFeedback, setPharmacyPasswordFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isSavingPharmPassword, setIsSavingPharmPassword] = useState(false);
  const [rejectionModalWarehouse, setRejectionModalWarehouse] = useState<Warehouse | null>(null);
  const [whRejectionReasonInput, setWhRejectionReasonInput] = useState('');
  const [confirmRejectOrderId, setConfirmRejectOrderId] = useState<string | null>(null);
  const [confirmDeletePharmId, setConfirmDeletePharmId] = useState<string | null>(null);
  const [confirmDeleteWhId, setConfirmDeleteWhId] = useState<string | null>(null);
  const [showClearAllModal, setShowClearAllModal] = useState(false);
  const [isClearingPharmacies, setIsClearingPharmacies] = useState(false);

  // Order Deletion State
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [deleteOrderRestoreStock, setDeleteOrderRestoreStock] = useState<boolean>(true);
  const [showClearOrdersModal, setShowClearOrdersModal] = useState(false);
  const [clearOrdersFilter, setClearOrdersFilter] = useState<'delivered_or_rejected' | 'pending' | 'all'>('delivered_or_rejected');
  const [isDeletingOrder, setIsDeletingOrder] = useState<boolean>(false);

  // Database Full Reset & Wipe State
  const [showResetDatabaseModal, setShowResetDatabaseModal] = useState(false);
  const [isWipingDatabase, setIsWipingDatabase] = useState(false);

  // Delivery Modal State
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('delivery_by_platform');
  const [shippingCompany, setShippingCompany] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');

  // Metrics calculation
  const pendingPharmacies = pharmacies.filter(p => p.status === 'pending');
  const totalPharmacies = pharmacies.length;
  const activeOffers = products.filter(p => p.status === 'available' && p.quantity > 0).length;
  const newOrders = orders.filter(o => o.status === 'pending').length;
  const completedOrders = orders.filter(o => o.status === 'delivered').length;
  const totalVolume = orders
    .filter(o => o.status !== 'rejected' && o.status !== 'cancelled')
    .reduce((acc, curr) => acc + curr.total, 0);

  // Filtered orders
  const filteredOrders = orders.filter(o => {
    if (orderStatusFilter === 'all') return true;
    return o.status === orderStatusFilter;
  });

  const handleOpenDeliveryModal = (order: Order) => {
    setSelectedOrderForDelivery(order);
    setDeliveryMethod(order.deliveryMethod || 'delivery_by_platform');
    setShippingCompany(order.shippingCompany || '');
    setTrackingNumber(order.trackingNumber || '');
    setDeliveryNotes(order.deliveryNotes || '');
  };

  const handleSaveDeliveryAndConfirm = () => {
    if (!selectedOrderForDelivery) return;
    onUpdateOrderStatus(selectedOrderForDelivery.orderId, 'confirmed', {
      deliveryMethod,
      shippingCompany: deliveryMethod === 'shipping_company' ? shippingCompany : undefined,
      trackingNumber: deliveryMethod === 'shipping_company' ? trackingNumber : undefined,
      deliveryNotes,
    });
    setSelectedOrderForDelivery(null);
  };

  const handleOpenRejectionModal = (pharm: Pharmacy) => {
    setRejectionModalPharmacy(pharm);
    setRejectionReasonInput('ترخيص الصيدلية غير مكتمل أو منتهي الصلاحية');
  };

  const handleConfirmRejection = () => {
    if (!rejectionModalPharmacy) return;
    onRejectPharmacy(rejectionModalPharmacy.pharmacyId, rejectionReasonInput);
    setRejectionModalPharmacy(null);
    setRejectionReasonInput('');
  };

  return (
    <div className="space-y-4 sm:space-y-6 pb-20 md:pb-8 w-full max-w-full overflow-hidden">
      
      {/* Admin Top Header Banner */}
      <div className="bg-slate-900 text-white p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="p-1 sm:p-1.5 rounded-lg sm:rounded-xl bg-amber-500 text-slate-900 font-bold">
              <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <h1 className="text-lg sm:text-2xl font-black">لوحة تحكم مدير المنصة</h1>
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/40">
              سوق الأدوية الوسيط
            </span>
          </div>
          <p className="text-[11px] sm:text-xs text-slate-400">
            تنسيق التبادل بين الصيدليات، متابعة طلبات الشراء، والموافقة على الصيدليات الجديدة
          </p>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onCloseAdmin}
            className="px-3 py-2 rounded-lg sm:rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition-colors shadow-sm shadow-purple-500/20"
          >
            العودة لسوق الأدوية
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="px-3 py-2 rounded-lg sm:rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white text-xs font-bold flex items-center gap-1 transition-colors"
              title="تسجيل الخروج"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>خروج</span>
            </button>
          )}
        </div>
      </div>

      {/* Database Management & Operations Action Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl sm:rounded-3xl p-3.5 sm:p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xs sm:text-sm font-black text-slate-900">
              مركز إدارة المعاملات وقاعدة البيانات
            </h2>
            <p className="text-[11px] text-slate-500">
              حذف المعاملات والطلبات (القديمة أو الجديدة)، تفريغ الصيدليات المسجلة، وبدء جديد
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Action 1: Delete Orders / Transactions */}
          <button
            type="button"
            onClick={() => setShowClearOrdersModal(true)}
            className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            title="حذف المعاملات القديمة أو الجديدة أو مسح كل الأوردرات"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-600" />
            <span>حذف المعاملات والطلبات ({orders.length})</span>
          </button>

          {/* Action 2: Wipe Pharmacies */}
          <button
            type="button"
            onClick={() => setShowClearAllModal(true)}
            className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            title="مسح وتفريغ جميع الصيدليات المسجلة"
          >
            <Building2 className="w-3.5 h-3.5 text-amber-600" />
            <span>حذف الصيدليات المسجلة ({pharmacies.length})</span>
          </button>

          {/* Action 3: Complete Database Wipe & Fresh Start */}
          <button
            type="button"
            onClick={() => setShowResetDatabaseModal(true)}
            className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
            title="مسح كافة البيانات من قاعدة البيانات والبدء من جديد"
          >
            <RefreshCw className="w-3.5 h-3.5 text-red-400" />
            <span>تصفير قاعدة البيانات والبدء من جديد</span>
          </button>
        </div>
      </div>

      {/* Periodic Auto-Cleanup & Database Load Optimization Card */}
      <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl sm:rounded-3xl p-3.5 sm:p-4 shadow-xs space-y-2.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xs sm:text-sm font-black text-emerald-950">
                  الصيانة والتنظيف الدوري التلقائي
                </h2>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                  تلقائي كل 24 ساعة
                </span>
              </div>
              <p className="text-[11px] text-emerald-900/80 leading-relaxed">
                أصناف منتهية/محذوفة (+7 أيام) • طلبات مكتملة/مرفوضة (+30 يوماً) • سجلات المزامنة والسلات القديمة
              </p>
              {cleanupSummary && (
                <p className="text-[10px] font-bold text-emerald-800">
                  آخر تنظيف: {new Date(cleanupSummary.lastRunAt).toLocaleString('ar-EG')} — تم حذف {cleanupSummary.totalDeleted} سجل
                  {cleanupSummary.totalDeleted > 0 && (
                    <span>
                      {' '}(أصناف: {cleanupSummary.deletedProducts} | طلبات: {cleanupSummary.deletedOrders} | مجموعات: {cleanupSummary.deletedOrderGroups} | سلات: {cleanupSummary.deletedCarts} | مزامنة: {cleanupSummary.deletedSyncLogs})
                    </span>
                  )}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={handleRunPeriodicCleanup}
            disabled={isRunningCleanup}
            className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs shrink-0 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRunningCleanup ? 'animate-spin' : ''}`} />
            <span>{isRunningCleanup ? 'جاري التنظيف...' : 'تشغيل التنظيف الدوري الآن'}</span>
          </button>
        </div>

        {cleanupFeedback && (
          <div className="p-2.5 rounded-xl bg-white/90 border border-emerald-200 text-emerald-900 text-[11px] font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{cleanupFeedback}</span>
          </div>
        )}
      </div>

      {/* المؤشرات الرئيسية (KPIs) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3">
        
        {/* طلبات الانضمام المعلقة */}
        <button
          type="button"
          onClick={() => setActiveTab('pending')}
          className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl border text-right transition-all shadow-xs ${
            pendingPharmacies.length > 0 
              ? 'bg-amber-50 border-amber-300 ring-1 ring-amber-400' 
              : 'bg-white border-slate-200'
          }`}
        >
          <div className="flex items-center justify-between text-amber-600 mb-1">
            <span className="text-[11px] sm:text-xs font-bold text-amber-900">طلبات جديدة</span>
            <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-600" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-amber-800">{pendingPharmacies.length}</p>
          <span className="text-[10px] text-amber-700 font-bold block truncate">
            {pendingPharmacies.length > 0 ? 'بانتظار موافقتك' : 'لا توجد طلبات معلقة'}
          </span>
        </button>

        {/* الصيدليات المعتمدة */}
        <div className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] sm:text-xs font-bold text-slate-500">الصيدليات</span>
            <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-600" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-slate-900">{totalPharmacies}</p>
          <span className="text-[10px] text-red-700 font-semibold block truncate">مسجلة بالمنصة</span>
        </div>

        {/* العروض */}
        <div className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] sm:text-xs font-bold text-slate-500">العروض</span>
            <Package className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-red-600" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-slate-900">{activeOffers}</p>
          <span className="text-[10px] text-red-700 font-semibold block truncate">صنف متاح</span>
        </div>

        {/* الطلبات الجديدة */}
        <div className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-amber-200 bg-amber-50/20 shadow-xs">
          <div className="flex items-center justify-between text-amber-600 mb-1">
            <span className="text-[11px] sm:text-xs font-bold text-amber-900">طلبات الشراء</span>
            <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-600" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-amber-700">{newOrders}</p>
          <span className="text-[10px] text-amber-800 font-semibold block truncate">تحتاج توجيه التوصيل</span>
        </div>

        {/* الطلبات المكتملة */}
        <div className="bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] sm:text-xs font-bold text-slate-500">المكتملة</span>
            <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-slate-900">{completedOrders}</p>
          <span className="text-[10px] text-emerald-700 font-semibold block truncate">تم تسليمها</span>
        </div>

        {/* إجمالي التداولات */}
        <div className="col-span-2 sm:col-span-1 bg-white p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-400 mb-1">
            <span className="text-[11px] sm:text-xs font-bold text-slate-500">التداولات</span>
            <TrendingUp className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-600" />
          </div>
          <p className="text-xl sm:text-2xl font-black text-indigo-900">{totalVolume}</p>
          <span className="text-[10px] text-indigo-700 font-semibold block truncate">جنيه مصري</span>
        </div>

      </div>

      {/* Tabs Selector: الطلبات | طلبات الاعتماد | إدارة الصيدليات | إدارة العروض */}
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold transition-all ${
            activeTab === 'orders'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          طلبات التبادل والتوصيل ({orders.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('pending')}
          className={`relative px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'pending'
              ? 'bg-amber-600 text-white shadow-xs'
              : 'bg-white text-amber-900 hover:bg-amber-50 border border-amber-200'
          }`}
        >
          <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-500" />
          <span>موافقة الصيدليات الجديدة</span>
          {pendingPharmacies.length > 0 && (
            <span className="bg-rose-600 text-white text-[9px] sm:text-[10px] font-black px-1.5 py-0.2 rounded-full">
              {pendingPharmacies.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('pharmacies')}
          className={`px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold transition-all ${
            activeTab === 'pharmacies'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          الصيدليات المسجلة ({pharmacies.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('offers')}
          className={`px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold transition-all ${
            activeTab === 'offers'
              ? 'bg-slate-900 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          عروض السوق ({products.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('warehouses')}
          className={`px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'warehouses'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white text-indigo-950 hover:bg-indigo-50 border border-indigo-200'
          }`}
        >
          <Building2 className="w-3.5 h-3.5 text-indigo-500" />
          <span>المخازن وشركات التوزيع ({warehouses.length})</span>
          {warehouses.filter(w => w.status === 'pending').length > 0 && (
            <span className="bg-rose-600 text-white text-[9px] font-black px-1.5 py-0.2 rounded-full">
              {warehouses.filter(w => w.status === 'pending').length} معلق
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('cosmetics')}
          className={`px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'cosmetics'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'bg-white text-rose-950 hover:bg-rose-50 border border-rose-200'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-rose-500" />
          <span>إدارة مستحضرات الكوزماتكس ({cosmetics.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('system')}
          className={`px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'system'
              ? 'bg-emerald-700 text-white shadow-xs'
              : 'bg-white text-emerald-950 hover:bg-emerald-50 border border-emerald-200'
          }`}
        >
          <Activity className="w-3.5 h-3.5 text-emerald-600" />
          <span>حالة النظام والنسخ الاحتياطي</span>
        </button>
      </div>

      {/* TAB 1: ORDERS SECTION */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          
          {/* Order Status Filters & Batch Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: 'جميع الطلبات' },
                { id: 'pending', label: '🟡 جديد (في الانتظار)' },
                { id: 'confirmed', label: '🔵 تم التأكيد' },
                { id: 'shipping', label: '🚚 جاري التوصيل' },
                { id: 'delivered', label: '🟢 تم التسليم' },
                { id: 'rejected', label: '🔴 مرفوض' },
              ].map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setOrderStatusFilter(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    orderStatusFilter === f.id
                      ? 'bg-red-600 text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Batch delete / clean transactions button for Manager */}
            {onClearOrders && (
              <button
                type="button"
                onClick={() => setShowClearOrdersModal(true)}
                className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                title="حذف وتنظيف المعاملات المكتملة أو القديمة أو الجديدة"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                <span>حذف المعاملات والطلبات ({orders.length})</span>
              </button>
            )}
          </div>

          {/* Orders Cards */}
          <div className="space-y-4">
            {filteredOrders.length === 0 ? (
              <div className="p-8 text-center bg-white rounded-3xl border border-slate-200 text-slate-400">
                لا توجد طلبات تطابق الفلتر المحدد
              </div>
            ) : (
              filteredOrders.map((order, orderIdx) => (
                <div 
                  key={order.orderId ? `admin-order-${order.orderId}-${orderIdx}` : `admin-order-${orderIdx}`}
                  className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden"
                >
                  {/* Top Bar */}
                  <div className="px-5 py-3 bg-slate-50 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-black text-slate-900 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                        طلب #{order.orderId}
                      </span>
                      <span className="text-xs text-slate-500">
                        {new Date(order.createdAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })} - {new Date(order.createdAt).toLocaleDateString('ar-EG')}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full border bg-white">
                        {order.status === 'pending' && '🟡 جديد في انتظار التنسيق'}
                        {order.status === 'confirmed' && '🔵 تم التأكيد وجاري تجهيز الشحن'}
                        {order.status === 'shipping' && '🚚 في طريق التوصيل'}
                        {order.status === 'delivered' && '🟢 تم التسليم'}
                        {order.status === 'rejected' && '🔴 طلب مرفوض'}
                      </span>
                    </div>
                  </div>

                  {/* Body Details */}
                  <div className="p-5 space-y-4">
                    
                    {/* Buyer & Seller Contact info */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      
                      {/* Seller Card */}
                      <div className="p-3.5 rounded-2xl bg-red-50/40 border border-red-100 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-red-800">الصيدلية البائعة:</span>
                          <span className="text-xs font-black text-slate-900">{order.sellerPharmacyName}</span>
                        </div>
                        <p className="text-xs text-slate-600">الهاتف: <strong className="text-slate-900 font-mono">{order.sellerPhone}</strong></p>
                        <p className="text-[11px] text-slate-600">
                          المنطقة: <strong>{order.sellerArea || 'معتمدة'}</strong> ({order.sellerGovernorate || 'القاهرة'})
                        </p>
                        
                        {/* Quick Contact buttons */}
                        <div className="pt-1 flex items-center gap-2">
                          <a
                            href={`tel:${order.sellerPhone}`}
                            className="px-2.5 py-1 rounded-lg bg-white border border-red-200 text-red-800 text-[11px] font-bold flex items-center gap-1 hover:bg-red-50"
                          >
                            <Phone className="w-3 h-3" />
                            <span>اتصال بالبائع</span>
                          </a>
                          <a
                            href={`https://wa.me/2${order.sellerPhone.replace(/[^0-9]/g, '')}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-1 hover:bg-emerald-700"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>واتساب البائع</span>
                          </a>
                        </div>
                      </div>

                      {/* Buyer Card */}
                      <div className="p-3.5 rounded-2xl bg-blue-50/50 border border-blue-100 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-blue-800">الصيدلية المشترية:</span>
                          <span className="text-xs font-black text-slate-900">{order.buyerPharmacyName}</span>
                        </div>
                        <p className="text-xs text-slate-600">الهاتف: <strong className="text-slate-900 font-mono">{order.buyerPhone}</strong></p>
                        <p className="text-[11px] text-slate-600">
                          المنطقة: <strong>{order.buyerArea || 'معتمدة'}</strong> ({order.buyerGovernorate || 'القاهرة'})
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">العنوان: {order.buyerAddress}</p>
                        
                        {/* Quick Contact buttons */}
                        <div className="pt-1 flex items-center gap-2">
                          <a
                            href={`tel:${order.buyerPhone}`}
                            className="px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-blue-800 text-[11px] font-bold flex items-center gap-1 hover:bg-blue-50"
                          >
                            <Phone className="w-3 h-3" />
                            <span>اتصال بالمشتري</span>
                          </a>
                          <a
                            href={`https://wa.me/2${order.buyerPhone.replace(/[^0-9]/g, '')}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold flex items-center gap-1 hover:bg-emerald-700"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>واتساب المشتري</span>
                          </a>
                        </div>
                      </div>

                    </div>

                    {/* Proximity & Distance Logistics Assessment for Admin */}
                    {(() => {
                      const assessment = assessDistance(order.distanceKm, order.isSameArea);
                      const hasCoords = !!(order.sellerLat && order.sellerLng && order.buyerLat && order.buyerLng);
                      return (
                        <div className={`p-3.5 rounded-2xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          assessment.badgeColor === 'emerald'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                            : assessment.badgeColor === 'amber'
                            ? 'bg-amber-50 border-amber-300 text-amber-950'
                            : 'bg-rose-50 border-rose-300 text-rose-950'
                        }`}>
                          <div className="flex items-start gap-2">
                            {assessment.badgeColor === 'emerald' ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                            ) : (
                              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            )}
                            <div>
                              <div className="flex items-center gap-2">
                                <strong className="font-bold">{assessment.title}:</strong>
                                {order.distanceKm !== undefined && (
                                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-800">
                                    {formatDistanceKm(order.distanceKm)}
                                  </span>
                                )}
                              </div>
                              <p className="font-normal text-[11px] mt-0.5 text-slate-700 leading-relaxed">
                                {order.isSameArea
                                  ? `البائع والمشتري في نفس المنطقة (${order.buyerArea}) — الشحن محلي سريع وتكلفة التوصيل اقتصادية.`
                                  : `البائع في (${order.sellerArea || 'منطقة أخرى'}) بينما المشتري في (${order.buyerArea || 'منطقة أخرى'}). تنبيه: المسافة بعيدة وتكلفة الشحن ستكون مرتفعة؛ يرجى مراجعتها وتأكيدها مع الصيدليتين قبل إرسال المندوب.`}
                              </p>
                            </div>
                          </div>

                          {hasCoords && (
                            <a
                              href={`https://www.google.com/maps/dir/?api=1&origin=${order.sellerLat},${order.sellerLng}&destination=${order.buyerLat},${order.buyerLng}`}
                              target="_blank"
                              rel="noreferrer"
                              className="shrink-0 px-3 py-1.5 rounded-xl bg-white border border-slate-300 hover:border-red-500 text-slate-800 text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
                            >
                              <MapPin className="w-3.5 h-3.5 text-red-600" />
                              <span>مسار الرحلة على خرائط جوجل</span>
                              <ExternalLink className="w-3 h-3 text-slate-400" />
                            </a>
                          )}
                        </div>
                      );
                    })()}

                    {/* Items & Value */}
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <span className="text-[11px] font-bold text-slate-500">المنتجات والكميات المطلوبة:</span>
                        <div className="flex flex-wrap gap-2">
                          {(order.items || []).map((it, idx) => (
                            <span key={`admin-item-${order.orderId || 'ord'}-${it.productId || 'p'}-${idx}`} className="bg-white px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-bold text-slate-800">
                              {it.name} × {it.quantity} ({it.totalPrice} ج.م)
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="text-left shrink-0">
                        <span className="text-[11px] text-slate-400 block">إجمالي القيمة:</span>
                        <span className="text-xl font-black text-red-700">{order.total} جنيه</span>
                      </div>
                    </div>

                    {/* Delivery Status & Notes */}
                    <div className="text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-100/70">
                      <div>
                        <span className="font-bold text-slate-700">طريقة التوصيل الحالية: </span>
                        <span>
                          {order.deliveryMethod === 'delivery_by_platform' && 'توصيل عن طريق سوق الأدوية'}
                          {order.deliveryMethod === 'shipping_company' && `شركة شحن (${order.shippingCompany || 'شحن'}) - بوليصة #${order.trackingNumber || 'قيد الإصدار'}`}
                          {order.deliveryMethod === 'pickup_from_seller' && 'استلام مباشر من صيدلية البائع'}
                        </span>
                      </div>

                      {order.deliveryNotes && (
                        <div className="text-slate-500">
                          ملاحظات التوصيل: {order.deliveryNotes}
                        </div>
                      )}
                    </div>

                    {/* Action Buttons for Admin Workflow */}
                    <div className="pt-2 flex flex-wrap items-center gap-2 border-t border-slate-100">
                      
                      {/* Step 1: Confirm Order or Reject */}
                      {order.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOpenDeliveryModal(order)}
                            className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl bg-red-600 hover:bg-red-700 text-white text-[11px] sm:text-xs font-black shadow-sm shadow-red-500/20 transition-colors flex items-center gap-1.5 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>تأكيد الطلب وتعيين التوصيل</span>
                          </button>

                          {confirmRejectOrderId === order.orderId ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onUpdateOrderStatus(order.orderId, 'rejected');
                                  setConfirmRejectOrderId(null);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                              >
                                تأكيد الرفض
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmRejectOrderId(null)}
                                className="px-2 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold"
                              >
                                إلغاء
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmRejectOrderId(order.orderId)}
                              className="px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg sm:rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] sm:text-xs font-bold transition-colors"
                            >
                              رفض الطلب
                            </button>
                          )}
                        </>
                      )}

                      {/* Step 2: From confirmed -> shipping */}
                      {order.status === 'confirmed' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onUpdateOrderStatus(order.orderId, 'shipping')}
                            className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-[11px] sm:text-xs font-black shadow-xs transition-colors flex items-center gap-1.5"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            <span>تغيير الحالة إلى "جاري التوصيل"</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenDeliveryModal(order)}
                            className="px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg sm:rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] sm:text-xs font-bold transition-colors"
                          >
                            تعديل بيانات التوصيل
                          </button>
                        </>
                      )}

                      {/* Step 3: From shipping -> delivered */}
                      {order.status === 'shipping' && (
                        <button
                          type="button"
                          onClick={() => onUpdateOrderStatus(order.orderId, 'delivered')}
                          className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] sm:text-xs font-black shadow-xs transition-colors flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>تأكيد التسليم بنجاح (تم الاستلام)</span>
                        </button>
                      )}

                      {/* If completed */}
                      {order.status === 'delivered' && (
                        <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>اكتملت المعاملة بنجاح</span>
                        </span>
                      )}

                      {/* Manager Delete Order Button */}
                      {onDeleteOrder && (
                        <div className="mr-auto flex items-center gap-2">
                          {confirmDeleteOrderId === order.orderId ? (
                            <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-rose-50 border border-rose-300 rounded-xl animate-in fade-in">
                              <span className="text-[11px] font-black text-rose-900 px-1">
                                حذف المعاملة نهائياً؟
                              </span>
                              {(order.status === 'pending' || order.status === 'confirmed') && (
                                <label className="flex items-center gap-1 text-[10px] text-slate-700 bg-white px-2 py-1 rounded-lg border border-slate-200 cursor-pointer">
                                  <input
                                    type="checkbox"
                                    checked={deleteOrderRestoreStock}
                                    onChange={e => setDeleteOrderRestoreStock(e.target.checked)}
                                    className="rounded text-red-600 focus:ring-0"
                                  />
                                  <span>استرجاع الكميات للمخزون</span>
                                </label>
                              )}
                              <button
                                type="button"
                                disabled={isDeletingOrder}
                                onClick={async () => {
                                  setIsDeletingOrder(true);
                                  await onDeleteOrder(order.orderId, deleteOrderRestoreStock);
                                  setIsDeletingOrder(false);
                                  setConfirmDeleteOrderId(null);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-black transition-colors cursor-pointer disabled:opacity-50"
                              >
                                {isDeletingOrder ? 'جاري الحذف...' : 'نعم، احذف المعاملة'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteOrderId(null)}
                                className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 text-[11px] font-bold transition-colors cursor-pointer"
                              >
                                إلغاء
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteOrderId(order.orderId);
                                setDeleteOrderRestoreStock(true);
                              }}
                              className="px-2.5 py-1.5 rounded-lg sm:rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                              title="حذف هذا الطلب نهائياً من المعاملات"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                              <span>حذف المعاملة</span>
                            </button>
                          )}
                        </div>
                      )}

                    </div>

                  </div>
                </div>
              ))
            )}
          </div>

        </div>
      )}

      {/* TAB 2: PENDING APPROVALS FOR NEW PHARMACIES */}
      {activeTab === 'pending' && (
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-3.5 sm:p-4 border-b border-slate-100 bg-amber-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-600" />
                <span>طلبات انضمام الصيدليات الجديدة بانتظار موافقة المدير</span>
              </h2>
              <p className="text-[11px] text-slate-500">
                يجب مراجعة ترخيص كل صيدلية وبياناتها والموافقة عليها لتتمكن من البيع والشراء في المنصة
              </p>
            </div>
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 self-start sm:self-center">
              {pendingPharmacies.length} صيدليات بانتظار القرار
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {pendingPharmacies.length === 0 ? (
              <div className="p-8 text-center">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-3">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">لا توجد طلبات معلقة حالياً</h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  تمت مراجعة جميع طلبات تسجيل الصيدليات بنجاح. أي صيدلية جديدة تسجل ستظهر هنا مباشرة لتتخذ قرار القبول أو الرفض.
                </p>
              </div>
            ) : (
              pendingPharmacies.map((pharm, pharmIdx) => (
                <div key={pharm.pharmacyId ? `pending-pharm-${pharm.pharmacyId}-${pharmIdx}` : `pending-pharm-${pharmIdx}`} className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/50 transition-colors">
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="p-1.5 rounded-xl bg-amber-100 text-amber-800">
                        <Building2 className="w-4 h-4" />
                      </span>
                      <h3 className="text-base font-black text-slate-900">{pharm.name}</h3>
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                        بانتظار موافقتك كمدير
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        #{pharm.pharmacyId}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs pt-1">
                      <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                        <span className="text-slate-400 block text-[10px] font-bold">الصيدلي المسؤول</span>
                        <span className="font-bold text-slate-800">{pharm.ownerName}</span>
                      </div>

                      <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                        <span className="text-slate-400 block text-[10px] font-bold">رقم الهاتف للتواصل</span>
                        <a 
                          href={`tel:${pharm.phone}`}
                          className="font-mono font-bold text-red-700 hover:text-red-900 flex items-center gap-1"
                          dir="ltr"
                        >
                          <Phone className="w-3 h-3" />
                          <span>{pharm.phone}</span>
                        </a>
                      </div>

                      <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                        <span className="text-slate-400 block text-[10px] font-bold">الموقع الجغرافي</span>
                        <span className="font-bold text-slate-800">{pharm.governorate} - {pharm.area}</span>
                      </div>
                    </div>

                    <div className="text-xs text-slate-600 bg-slate-50/70 p-2.5 rounded-xl border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <span className="text-slate-400 text-[10px] font-bold ml-1">العنوان بالتفصيل:</span>
                        <span>{pharm.address}</span>
                      </div>
                      
                      {pharm.latitude && pharm.longitude && (
                        <a
                          href={`https://www.google.com/maps?q=${pharm.latitude},${pharm.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-bold text-red-700 hover:text-red-900 flex items-center gap-1 shrink-0"
                        >
                          <MapPin className="w-3 h-3 text-red-600" />
                          <span>معاينة الموقع بالخريطة</span>
                          <ExternalLink className="w-2.5 h-2.5 text-slate-400" />
                        </a>
                      )}
                    </div>

                    {pharm.commercialRegister && (
                      <div className="text-[11px] text-slate-600 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-slate-400" />
                        <span>السجل التجاري / الترخيص: </span>
                        <span className="font-mono font-bold text-slate-800">{pharm.commercialRegister}</span>
                      </div>
                    )}

                    <div className="text-[10px] text-slate-400">
                      تاريخ التقديم: {new Date(pharm.createdAt).toLocaleString('ar-EG')}
                    </div>
                  </div>

                  {/* قرار المدير: قبول أو رفض */}
                  <div className="flex sm:flex-row lg:flex-col items-stretch gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                    <button
                      type="button"
                      onClick={() => onApprovePharmacy(pharm.pharmacyId)}
                      className="flex-1 lg:flex-initial px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-xs transition-colors flex items-center justify-center gap-1.5"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>قبول واعتماد الصيدلية</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenRejectionModal(pharm)}
                      className="flex-1 lg:flex-initial px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
                    >
                      <UserX className="w-4 h-4" />
                      <span>رفض الطلب</span>
                    </button>

                    {onDeletePharmacy && (
                      confirmDeletePharmId === pharm.pharmacyId ? (
                        <div className="flex items-center gap-1 justify-center">
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeletePharmacy(pharm.pharmacyId);
                              setConfirmDeletePharmId(null);
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-rose-600 text-white text-[11px] font-bold cursor-pointer hover:bg-rose-700"
                          >
                            تأكيد الحذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePharmId(null)}
                            className="px-2 py-1.5 rounded-xl bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePharmId(pharm.pharmacyId)}
                          className="flex-1 lg:flex-initial px-3 py-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer"
                          title="حذف الصيدلية نهائياً من النظام"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف نهائي</span>
                        </button>
                      )
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ALL PHARMACIES MANAGEMENT */}
      {activeTab === 'pharmacies' && (
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-3.5 sm:p-4 border-b border-slate-100 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-black text-slate-900">إدارة كل الصيدليات المسجلة</h2>
              <p className="text-[11px] text-slate-500">متابعة حالة الاعتماد، الصيدليات النشطة، والمعطلة، والمرفوضة</p>
            </div>
            <div className="flex items-center gap-2 self-start sm:self-center">
              {onClearAllPharmacies && pharmacies.length > 0 && (
                showClearAllModal ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={async () => {
                        await onClearAllPharmacies();
                        setShowClearAllModal(false);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                    >
                      تأكيد المسح الشامل
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowClearAllModal(false)}
                      className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-[11px] font-bold"
                    >
                      إلغاء
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowClearAllModal(true)}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer"
                    title="مسح وتنظيف كل الصيدليات المسجلة"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    <span>مسح جميع الصيدليات</span>
                  </button>
                )
              )}
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-200 text-slate-700">
                الإجمالي: {pharmacies.length} صيدلية
              </span>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {pharmacies.length === 0 ? (
              <div className="p-12 text-center">
                <Building2 className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <p className="text-sm font-bold text-slate-700">لا توجد أي صيدليات مسجلة حالياً</p>
                <p className="text-xs text-slate-400 mt-1">تم تنظيف ومسح الصيدليات بالكامل من قاعدة البيانات وتطبيق سوق الأدوية</p>
              </div>
            ) : (
              pharmacies.map((pharm, pharmIdx) => (
              <div key={pharm.pharmacyId ? `all-pharm-${pharm.pharmacyId}-${pharmIdx}` : `all-pharm-${pharmIdx}`} className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 transition-colors">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Building2 className="w-4 h-4 text-red-600" />
                    <h3 className="text-sm font-bold text-slate-900">{pharm.name}</h3>
                    
                    {pharm.status === 'active' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                        معتمدة ونشطة
                      </span>
                    )}

                    {pharm.status === 'pending' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                        بانتظار الموافقة
                      </span>
                    )}

                    {pharm.status === 'rejected' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200">
                        مرفوضة
                      </span>
                    )}

                    {pharm.status === 'disabled' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                        معطلة مؤقتاً
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-600">
                    المسؤول: <span className="font-bold">{pharm.ownerName}</span> | الهاتف: <span className="font-mono font-bold" dir="ltr">{pharm.phone}</span>
                  </p>
                  
                  <p className="text-[11px] text-slate-400">
                    العنوان: {pharm.governorate} - {pharm.area} ({pharm.address})
                  </p>

                  {pharm.rejectionReason && (
                    <p className="text-[11px] text-rose-700 bg-rose-50 px-2 py-1 rounded-lg border border-rose-100">
                      سبب الرفض: {pharm.rejectionReason}
                    </p>
                  )}

                  {pharm.latitude && pharm.longitude && (
                    <div className="pt-0.5 flex items-center gap-2">
                      <a
                        href={`https://www.google.com/maps?q=${pharm.latitude},${pharm.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] font-bold text-red-700 hover:text-red-900 flex items-center gap-1"
                      >
                        <MapPin className="w-3 h-3 text-red-600" />
                        <span>معاينة الموقع بالخريطة</span>
                        <ExternalLink className="w-2.5 h-2.5 text-slate-400" />
                      </a>
                    </div>
                  )}
                </div>

                {/* أزرار الإجراءات السريعة للمدير */}
                <div className="flex flex-wrap items-center gap-1.5 shrink-0 pt-2 sm:pt-0">
                  {pharm.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onApprovePharmacy(pharm.pharmacyId)}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black transition-colors flex items-center gap-1"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>موافقة</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenRejectionModal(pharm)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold transition-colors flex items-center gap-1"
                      >
                        <UserX className="w-3.5 h-3.5" />
                        <span>رفض</span>
                      </button>
                    </>
                  )}

                  {pharm.status === 'active' && (
                    <button
                      type="button"
                      onClick={() => onTogglePharmacyStatus(pharm.pharmacyId)}
                      className="px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-[11px] font-bold transition-colors"
                    >
                      تعطيل الحساب
                    </button>
                  )}

                  {pharm.status === 'disabled' && (
                    <button
                      type="button"
                      onClick={() => onTogglePharmacyStatus(pharm.pharmacyId)}
                      className="px-2.5 py-1.5 rounded-lg border border-emerald-200 text-emerald-700 hover:bg-emerald-50 text-[11px] font-bold transition-colors"
                    >
                      إعادة التفعيل
                    </button>
                  )}

                  {pharm.status === 'rejected' && (
                    <button
                      type="button"
                      onClick={() => onApprovePharmacy(pharm.pharmacyId)}
                      className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold transition-colors cursor-pointer"
                    >
                      إعادة مراجعة واعتماد
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setPasswordModalPharmacy(pharm);
                      setPharmacyPasswordInput('');
                      setPharmacyPasswordFeedback(null);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer"
                    title="تعيين أو تغيير كلمة مرور الصيدلية للدخول برقم الهاتف"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>تعيين كلمة المرور</span>
                  </button>

                  {onDeletePharmacy && (
                    confirmDeletePharmId === pharm.pharmacyId ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeletePharmacy(pharm.pharmacyId);
                            setConfirmDeletePharmId(null);
                          }}
                          className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          تأكيد الحذف
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePharmId(null)}
                          className="px-2 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeletePharmId(pharm.pharmacyId)}
                        className="px-2 py-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer"
                        title="حذف الصيدلية نهائياً"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    )
                  )}
                </div>
              </div>
            )))}
          </div>
        </div>
      )}

      {/* TAB 3: OFFERS MANAGEMENT */}
      {activeTab === 'offers' && (
        <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-100 bg-slate-50">
            <h2 className="text-sm font-black text-slate-900">مراقبة عروض السوق</h2>
            <p className="text-xs text-slate-500">فحص العروض المعروضة للجمهور وإيقاف أي عرض غير لائق</p>
          </div>

          <div className="divide-y divide-slate-100">
            {products.map((prod, prodIdx) => (
              <div key={prod.productId ? `admin-prod-${prod.productId}-${prodIdx}` : `admin-prod-${prodIdx}`} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img src={prod.imageUrl} alt={prod.name} className="w-12 h-12 rounded-xl object-cover" />
                  <div>
                    <h3 className="text-xs font-bold text-slate-900">{prod.name}</h3>
                    <p className="text-[11px] text-slate-500">
                      الصيدلية: {prod.sellerPharmacyName} | المتاح: {prod.quantity} علبة | السعر: {prod.sellingPrice} ج.م
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                    prod.status === 'available' ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-600'
                  }`}>
                    {prod.status === 'available' ? 'متاح' : prod.status}
                  </span>

                  <button
                    type="button"
                    onClick={() => onToggleOfferStatus(prod.productId)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold hover:bg-slate-50 text-slate-700"
                  >
                    {prod.status === 'available' ? 'إيقاف العرض' : 'استئناف'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: WAREHOUSES & ORGA GATEWAY INTEGRATION (Requirement #20) */}
      {activeTab === 'warehouses' && (
        <div className="space-y-5">
          {/* Top Info Banner */}
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-l from-indigo-900 to-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <h2 className="text-base sm:text-lg font-black">بوابات ربط المستودعات وسيرفرات البريدج (Desktop Bridge)</h2>
              </div>
              <p className="text-xs text-indigo-200 mt-1 max-w-xl leading-relaxed">
                إدارة المستودعات الشاملة: إضافة مستودعات جديدة، تعديل البيانات والخصومات، مراقبة حالة البريدج الآلي، والاعتماد والحذف.
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
              <span className="text-xs bg-white/10 px-3 py-1.5 rounded-xl text-indigo-100 font-bold border border-white/10">
                المستودعات المسجلة: {warehouses.length}
              </span>

              {onAddWarehouse && (
                <button
                  type="button"
                  onClick={() => setShowAddWarehouseModal(true)}
                  className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-black text-xs flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة مستودع جديد</span>
                </button>
              )}
            </div>
          </div>

          {/* Warehouses Table (Requirement #20: إيقاف مخزن / إعادة تفعيل مخزن) */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-slate-900">دليل وإدارة مستودعات الأدوية</h3>
                <p className="text-xs text-slate-500">إضافة وتعديل وحذف المستودعات، وتفعيل أو إيقاف ربط البريدج</p>
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {warehouses.map(wh => {
                const conn = orgaGateway.getConnection(wh.id);
                const isConnected = conn?.status === 'connected';
                const isPending = wh.status === 'pending';

                return (
                  <div key={wh.id} className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isPending ? 'bg-amber-50/40' : ''}`}>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Building2 className="w-4 h-4 text-indigo-600" />
                        <h4 className="font-black text-slate-900 text-sm sm:text-base">
                          {wh.name}
                        </h4>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          isConnected 
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
                            : 'bg-rose-50 text-rose-800 border-rose-200'
                        }`}>
                          {isConnected ? '🟢 سيرفر الربط متصل' : '🔴 غير متصل'}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                          wh.status === 'active' 
                            ? 'bg-emerald-100 text-emerald-900' 
                            : isPending
                              ? 'bg-amber-100 text-amber-900 border border-amber-300'
                              : 'bg-slate-200 text-slate-700'
                        }`}>
                          {wh.status === 'active' ? 'تشغيل نشط ومفعل' : isPending ? '🟡 قيد المراجعة والاعتماد' : 'موقوف'}
                        </span>
                      </div>

                      <p className="text-xs text-slate-500">
                        {wh.address} • هاتف: <strong>{wh.phone}</strong> • التغطية: <strong>{wh.deliveryCoverage || 'القاهرة الكبرى'}</strong>
                      </p>

                      {/* Encrypted Password Status Badge */}
                      <div className="flex items-center gap-2 pt-1 flex-wrap">
                        <div className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200/90 rounded-lg px-2.5 py-1 text-xs">
                          <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="text-emerald-900 font-bold text-[11px]">حماية الحساب: مشفر ببصمة SHA-256</span>
                        </div>
                        {onUpdateWarehouse && (
                          <button
                            type="button"
                            onClick={() => setEditingWarehouse(wh)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold cursor-pointer"
                          >
                            <KeyRound className="w-3 h-3" />
                            <span>إعادة تعيين كلمة المرور</span>
                          </button>
                        )}
                        {wh.managerName && (
                          <span className="text-xs text-slate-500">
                            المسؤول: <strong className="text-slate-700">{wh.managerName}</strong>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-[11px] text-slate-400 pt-0.5">
                        <span>نوع الربط: <strong>الربط الرقمي المباشر (Desktop Agent)</strong></span>
                        <span>•</span>
                        <span>آخر نبض: <strong>{conn?.lastHeartbeatAt ? new Date(conn.lastHeartbeatAt).toLocaleTimeString('ar-EG') : 'منذ قليل'}</strong></span>
                        {conn?.pingMs !== undefined && (
                          <>
                            <span>•</span>
                            <span className="text-emerald-600 font-mono">استجابة: {conn.pingMs}ms</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
                      {onOpenWarehouseDashboard && (
                        <button
                          type="button"
                          onClick={() => onOpenWarehouseDashboard(wh.id)}
                          className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                        >
                          <Server className="w-3.5 h-3.5 text-indigo-200" />
                          <span>لوحة تحكم المخزن 🖥️</span>
                        </button>
                      )}

                      {isPending && onApproveWarehouse && (
                        <button
                          type="button"
                          onClick={() => onApproveWarehouse(wh.id)}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition-colors flex items-center gap-1 cursor-pointer shadow-xs"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>اعتماد وتفعيل</span>
                        </button>
                      )}

                      {isPending && onRejectWarehouse && (
                        <button
                          type="button"
                          onClick={() => {
                            setRejectionModalWarehouse(wh);
                            setWhRejectionReasonInput('عدم استيفاء السجل التجاري أو ترخيص التوزيع');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors cursor-pointer"
                        >
                          <span>رفض الطلب</span>
                        </button>
                      )}

                      {onSyncWarehouse && (
                        <button
                          type="button"
                          onClick={() => onSyncWarehouse(wh.id)}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>فحص ومزامنة</span>
                        </button>
                      )}

                      {!isPending && onToggleWarehouseStatus && (
                        <button
                          type="button"
                          onClick={() => onToggleWarehouseStatus(wh.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                            wh.status === 'active'
                              ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          }`}
                        >
                          {wh.status === 'active' ? 'إيقاف مؤقت' : 'إعادة تفعيل'}
                        </button>
                      )}

                      {onUpdateWarehouse && (
                        <button
                          type="button"
                          onClick={() => setEditingWarehouse(wh)}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-slate-600" />
                          <span>تعديل</span>
                        </button>
                      )}

                      {onDeleteWarehouse && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteWhId(wh.id)}
                          className="p-1.5 rounded-xl text-rose-500 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors cursor-pointer"
                          title="حذف المستودع نهائياً"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Sync Logs Table (Requirement #20: مشاهدة آخر Sync والأخطاء) */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 overflow-hidden shadow-xs space-y-2">
            <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-slate-900">سجل تدقيق عمليات المزامنة والترحيل (Sync Logs)</h3>
                <p className="text-xs text-slate-500">مراقبة حركات الربط وعمليات فحص الرصيد وإصدار الفواتير اللحظية</p>
              </div>
            </div>

            <div className="p-4 overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-bold pb-2">
                    <th className="p-2">المخزن</th>
                    <th className="p-2">نوع العملية</th>
                    <th className="p-2">الحالة</th>
                    <th className="p-2">التوقيت</th>
                    <th className="p-2">السجلات</th>
                    <th className="p-2">التفاصيل / الخطأ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orgaGateway.getSyncLogs().slice(0, 8).map(log => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="p-2 font-bold text-slate-800">{log.warehouseName}</td>
                      <td className="p-2 text-slate-600">
                        {log.type === 'inventory_sync' ? 'مزامنة مخزون' : log.type === 'invoice_write' ? 'إصدار فاتورة Orga' : log.type}
                      </td>
                      <td className="p-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          log.status === 'completed' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
                        }`}>
                          {log.status === 'completed' ? 'نجحت' : 'فشلت'}
                        </span>
                      </td>
                      <td className="p-2 text-slate-500">
                        {new Date(log.startedAt).toLocaleTimeString('ar-EG')}
                      </td>
                      <td className="p-2 font-bold text-slate-700">{log.recordsProcessed}</td>
                      <td className="p-2 text-slate-500">
                        {log.errorMessage ? (
                          <span className="text-rose-600 font-bold">{log.errorMessage}</span>
                        ) : (
                          <span className="text-emerald-700">تم الترحيل بسلاسة</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: COSMETICS MANAGEMENT */}
      {activeTab === 'cosmetics' && (
        <div className="space-y-5">
          {/* Top Banner */}
          <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-l from-rose-950 to-slate-950 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md border border-rose-900/40">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-rose-400" />
                <h2 className="text-base sm:text-lg font-black">إدارة مستحضرات الكوزماتكس والتجميل</h2>
              </div>
              <p className="text-xs text-rose-200 mt-1 max-w-xl leading-relaxed">
                أصناف التجميل الحصرية المعروضة للصيدليات والمخازن. بصفتك مديراً للمنصة، يمكنك إضافة وتعديل وحذف الأصناف، ومتابعة فواتيرها وشحنها مباشرة للمشترين.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingCosmetic(null);
                setShowAddCosmeticModal(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black flex items-center gap-2 transition-all cursor-pointer shadow-sm self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة صنف كوزماتكس جديد</span>
            </button>
          </div>

          {/* Cosmetics Products Table */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-slate-900">قائمة المستحضرات المعروضة ({cosmetics.length} صنف)</h3>
                <p className="text-xs text-slate-500">تحكم بالأسعار، نسب الخصم، والكميات المتوفرة للبيع</p>
              </div>
            </div>

            <div className="p-4 overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-bold pb-2">
                    <th className="p-2.5">المستحضر</th>
                    <th className="p-2.5">الماركة</th>
                    <th className="p-2.5">القسم</th>
                    <th className="p-2.5">سعر الجمهور</th>
                    <th className="p-2.5">الخصم</th>
                    <th className="p-2.5">سعر الجملة</th>
                    <th className="p-2.5">المخزون</th>
                    <th className="p-2.5 text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cosmetics.map(item => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="p-2.5">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                          />
                          <div>
                            <div className="font-black text-slate-900">{item.name}</div>
                            <div className="text-[10px] text-slate-400 line-clamp-1">{item.description}</div>
                          </div>
                        </div>
                      </td>
                      <td className="p-2.5 font-bold text-slate-700">{item.brand}</td>
                      <td className="p-2.5 text-slate-600">
                        {item.category === 'skin_care' ? 'عناية بالبشرة' : item.category === 'hair_care' ? 'عناية بالشعر' : item.category === 'makeup' ? 'مكياج' : 'عطور'}
                      </td>
                      <td className="p-2.5 font-mono text-slate-400 line-through">{item.originalPrice} ج.م</td>
                      <td className="p-2.5">
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 font-bold border border-emerald-200 font-mono">
                          {item.discount}%
                        </span>
                      </td>
                      <td className="p-2.5 font-mono font-black text-rose-700">{item.netPrice} ج.م</td>
                      <td className="p-2.5 font-mono font-bold text-slate-800">{item.quantity} قطعة</td>
                      <td className="p-2.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCosmetic(item);
                              setShowAddCosmeticModal(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                            title="تعديل"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCosmetic(item)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="حذف"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Cosmetics Orders Sub-Section */}
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  طلبات وفواتير الكوزماتكس الواردة (تجهيز وشحن الإدارة)
                </h3>
                <p className="text-xs text-slate-500">طلبات التوريد المباشرة المحولة إلى الإدارة لإصدار فواتيرها وشحنها</p>
              </div>
            </div>

            {orders.filter(o => o.orderId.includes('COSM') || o.sellerPharmacyId === 'platform-admin' || o.warehouseName?.includes('كوزماتكس')).length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                لا توجد طلبات كوزماتكس واردة حالياً.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {orders
                  .filter(o => o.orderId.includes('COSM') || o.sellerPharmacyId === 'platform-admin' || o.warehouseName?.includes('كوزماتكس'))
                  .map(ord => (
                    <div key={ord.orderId} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-xs bg-rose-50 text-rose-700 px-2 py-0.5 rounded-md border border-rose-200">
                            #{ord.orderId}
                          </span>
                          <h4 className="font-black text-slate-900 text-sm">
                            المشتري: {ord.buyerPharmacyName}
                          </h4>
                          <span className="text-[11px] text-slate-500 font-mono">
                            هاتف: {ord.buyerPhone}
                          </span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            ord.status === 'delivered' ? 'bg-emerald-100 text-emerald-800' :
                            ord.status === 'shipping' ? 'bg-sky-100 text-sky-800' :
                            ord.status === 'confirmed' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'
                          }`}>
                            {ord.status === 'delivered' ? 'تم التسليم' :
                             ord.status === 'shipping' ? 'جاري الشحن' :
                             ord.status === 'confirmed' ? 'تم تجهيز الفاتورة' : '🟡 قيد الانتظار'}
                          </span>
                        </div>

                        <div className="text-xs text-slate-600">
                          الأصناف: {ord.items.map(it => `${it.name} (${it.quantity} قطعة)`).join('، ')}
                        </div>

                        <div className="text-[11px] text-slate-400">
                          العنوان: {ord.buyerAddress || 'العنوان المسجل'} • الإجمالي: <strong className="font-mono text-slate-900">{ord.total.toLocaleString()} ج.م</strong>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap self-end sm:self-auto">
                        {ord.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => onUpdateOrderStatus(ord.orderId, 'confirmed')}
                            className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer"
                          >
                            تأكيد وتجهيز الفاتورة
                          </button>
                        )}
                        {ord.status === 'confirmed' && (
                          <button
                            type="button"
                            onClick={() => onUpdateOrderStatus(ord.orderId, 'shipping')}
                            className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            <span>تسليم للمندوب</span>
                          </button>
                        )}
                        {ord.status === 'shipping' && (
                          <button
                            type="button"
                            onClick={() => onUpdateOrderStatus(ord.orderId, 'delivered')}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>تم التسليم</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 7: SYSTEM HEALTH, TELEMETRY & SAFE BACKUP */}
      {activeTab === 'system' && (() => {
        const health = store.getSystemHealthSnapshot();
        const events = store.getOperationalEvents();
        void healthTick;
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1">
                <span className="text-[11px] font-bold text-slate-500 block">اتصال قاعدة البيانات السحابية</span>
                <span className={`text-sm font-black ${health.firebaseConnected ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {health.firebaseConnected ? '🟢 متصل (Firestore Live)' : '🟡 وضع احتياطي محلي'}
                </span>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1">
                <span className="text-[11px] font-bold text-slate-500 block">بوابة Orga ERP</span>
                <span className={`text-sm font-black ${health.orgaMode === 'mock' ? 'text-amber-700' : 'text-emerald-700'}`}>
                  {health.orgaMode === 'mock' ? 'محاكاة تجريبية (Simulator)' : 'بوابة حية (Live)'}
                </span>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1">
                <span className="text-[11px] font-bold text-slate-500 block">طلبات/فواتير متعثرة</span>
                <span className={`text-xl font-black font-mono ${health.failedOrders > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                  {health.failedOrders}
                </span>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1">
                <span className="text-[11px] font-bold text-slate-500 block">أحداث الأخطاء المسجلة</span>
                <span className={`text-xl font-black font-mono ${health.recentErrors > 0 ? 'text-amber-600' : 'text-emerald-700'}`}>
                  {health.recentErrors}
                </span>
              </div>
            </div>

            {/* Safe Backup Export & Integrity Validator */}
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-black text-slate-900">النسخ الاحتياطي الآمن والتحقق من سلامة البيانات</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    تصدير نسخة JSON كاملة دون أي كلمات مرور أو أسرار، مع إمكانية فحص صلاحية ملف النسخة الاحتياطية قبل الاستعادة.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        const json = store.exportSafeBackupSnapshot();
                        const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `souq-al-dawaa-backup-${new Date().toISOString().slice(0, 10)}.json`;
                        a.click();
                        URL.revokeObjectURL(url);
                        setBackupFeedback({ type: 'success', message: 'تم تنزيل النسخة الاحتياطية المشفرة من كلمات المرور بنجاح.' });
                      } catch (err: any) {
                        setBackupFeedback({ type: 'error', message: err?.message || 'تعذر تصدير النسخة الاحتياطية.' });
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تصدير نسخة احتياطية JSON</span>
                  </button>

                  <label className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>فحص صلاحية ملف نسخة</span>
                    <input
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const text = await file.text();
                          const res = store.validateBackupPayload(text);
                          if (res.valid && res.counts) {
                            setBackupFeedback({
                              type: 'success',
                              message: `الملف سليم ومتطابق: ${res.counts.pharmacies} صيدلية • ${res.counts.warehouses} مخزن • ${res.counts.products} عرض • ${res.counts.orders} طلب.`
                            });
                          } else {
                            setBackupFeedback({ type: 'error', message: res.error || 'ملف النسخة الاحتياطية غير صالح.' });
                          }
                        } catch {
                          setBackupFeedback({ type: 'error', message: 'تعذر قراءة الملف المختار.' });
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>

              {backupFeedback && (
                <div className={`p-3 rounded-xl border text-xs font-bold ${
                  backupFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}>
                  {backupFeedback.message}
                </div>
              )}
            </div>

            {/* Admin Account Password Security Setup */}
            <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-50 text-amber-700 border border-amber-200">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">تعيين / تغيير كلمة مرور حساب المدير</h3>
                  <p className="text-xs text-slate-500">تُحفظ كلمة المرور مشفرة بخوارزمية SHA-256 لتأمين الدخول إلى لوحة تحكم المدير</p>
                </div>
              </div>

              <form
                onSubmit={async e => {
                  e.preventDefault();
                  if (isSavingAdminPass) return;
                  setAdminPasswordFeedback(null);
                  setIsSavingAdminPass(true);
                  try {
                    const res = await store.setAdminPassword(adminNewPassword);
                    if (res.success) {
                      setAdminNewPassword('');
                      setAdminPasswordFeedback({ type: 'success', message: 'تم حفظ كلمة مرور الإدارة المشفرة بنجاح في قاعدة البيانات.' });
                    } else {
                      setAdminPasswordFeedback({ type: 'error', message: res.error || 'تعذر حفظ كلمة المرور.' });
                    }
                  } finally {
                    setIsSavingAdminPass(false);
                  }
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="password"
                  value={adminNewPassword}
                  onChange={e => setAdminNewPassword(e.target.value)}
                  placeholder="أدخل كلمة مرور جديدة (6 أحرف أو أرقام على الأقل)"
                  minLength={6}
                  dir="ltr"
                  className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs font-mono focus:outline-none focus:border-indigo-600"
                />
                <button
                  type="submit"
                  disabled={isSavingAdminPass || adminNewPassword.trim().length < 6}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                >
                  {isSavingAdminPass ? 'جاري الحفظ...' : 'حفظ كلمة مرور المدير'}
                </button>
              </form>

              {adminPasswordFeedback && (
                <div className={`p-3 rounded-xl border text-xs font-bold ${
                  adminPasswordFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}>
                  {adminPasswordFeedback.message}
                </div>
              )}
            </div>

            {/* Operational Telemetry Feed */}
            <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="p-4 border-b border-slate-100 bg-slate-50">
                <h3 className="text-sm font-black text-slate-900">سجل أحداث المراقبة والتشغيل (Operational Telemetry)</h3>
                <p className="text-xs text-slate-500">أحدث تنبيهات المصادقة والطلبات والتكامل دون حفظ أي بيانات خاصة بالعملاء</p>
              </div>
              {events.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  لا توجد أحداث أو أخطاء مسجلة خلال الجلسة الحالية، النظام يعمل باستقرار.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                  {events.slice(0, 30).map(ev => (
                    <div key={ev.id} className="p-3 sm:p-4 flex items-center justify-between gap-3 text-xs">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            ev.severity === 'error'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : ev.severity === 'warning'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-slate-100 text-slate-700'
                          }`}>
                            {ev.category}
                          </span>
                          <span className="font-bold text-slate-800">{ev.message}</span>
                        </div>
                        {ev.code && <span className="text-[10px] font-mono text-slate-400">Code: {ev.code}</span>}
                      </div>
                      <span className="text-[10px] font-mono text-slate-400 shrink-0">
                        {new Date(ev.timestamp).toLocaleTimeString('ar-EG')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {selectedOrderForDelivery && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Truck className="w-5 h-5 text-red-600" />
                  تعيين طريقة التوصيل (طلب #{selectedOrderForDelivery.orderId})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  من: {selectedOrderForDelivery.sellerPharmacyName} ⬅️ إلى: {selectedOrderForDelivery.buyerPharmacyName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderForDelivery(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              
              {/* Method choice */}
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  اختر وسيلة التوصيل:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'delivery_by_platform', label: 'توصيل سوق الأدوية' },
                    { id: 'shipping_company', label: 'شركة شحن' },
                    { id: 'pickup_from_seller', label: 'استلام من البائع' },
                  ].map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setDeliveryMethod(m.id as DeliveryMethod)}
                      className={`p-2.5 rounded-xl border text-center font-bold transition-all ${
                        deliveryMethod === m.id
                          ? 'bg-red-50 border-red-500 text-red-900 shadow-xs ring-1 ring-red-500'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* If shipping company, ask company name and tracking number */}
              {deliveryMethod === 'shipping_company' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">اسم شركة الشحن:</label>
                    <input
                      type="text"
                      value={shippingCompany}
                      onChange={e => setShippingCompany(e.target.value)}
                      placeholder="مثلاً: أرامكس / بوسطة"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">رقم الشحنة (البوليصة):</label>
                    <input
                      type="text"
                      value={trackingNumber}
                      onChange={e => setTrackingNumber(e.target.value)}
                      placeholder="مثلاً: TRK-987421"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                </div>
              )}

              {/* Delivery notes */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">ملاحظات التوصيل للطرفين:</label>
                <textarea
                  rows={2}
                  value={deliveryNotes}
                  onChange={e => setDeliveryNotes(e.target.value)}
                  placeholder="مثلاً: مندوب سوق الأدوية يستلم غداً الساعة 1 ظهراً من صيدلية النور ويسلمها لصيدلية الشفاء"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>

              {/* Actions */}
              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveDeliveryAndConfirm}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-sm shadow-red-500/20 cursor-pointer"
                >
                  حفظ وتأكيد الطلب
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrderForDelivery(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                >
                  إلغاء
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* 13. Modal: رفض طلب انضمام الصيدلية مع ذكر السبب */}
      {rejectionModalPharmacy && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full p-4 sm:p-5 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-xl bg-rose-100 text-rose-700">
                  <UserX className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900">
                    رفض تسجيل الصيدلية
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {rejectionModalPharmacy.name} (#{rejectionModalPharmacy.pharmacyId})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRejectionModalPharmacy(null)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  أسباب شائعة للرفض (اختر سبب):
                </label>
                <div className="space-y-1.5">
                  {[
                    'ترخيص الصيدلية غير مكتمل أو منتهي الصلاحية',
                    'تعذر التواصل والتحقق من الصيدلي المسؤول',
                    'العنوان المسجل خارج النطاق الجغرافي المتاح حالياً',
                    'بيانات السجل التجاري غير مطابقة للأوراق الرسمية',
                  ].map((reason, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setRejectionReasonInput(reason)}
                      className={`w-full text-right p-2 rounded-xl border text-[11px] font-semibold transition-all ${
                        rejectionReasonInput === reason
                          ? 'bg-rose-50 border-rose-400 text-rose-900 font-bold'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      • {reason}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  نص سبب الرفض الموجه للصيدلية:
                </label>
                <textarea
                  rows={3}
                  value={rejectionReasonInput}
                  onChange={e => setRejectionReasonInput(e.target.value)}
                  placeholder="اكتب سبب الرفض بالتفصيل ليظهر للصيدلية..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-rose-500 focus:outline-hidden"
                />
              </div>

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleConfirmRejection}
                  disabled={!rejectionReasonInput.trim()}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5"
                >
                  <UserX className="w-4 h-4" />
                  <span>تأكيد رفض الطلب</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRejectionModalPharmacy(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Set/Reset Pharmacy Password */}
      {passwordModalPharmacy && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4" dir="rtl">
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full p-4 sm:p-5 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-xl bg-amber-100 text-amber-800">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900">
                    تعيين كلمة مرور للصيدلية
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {passwordModalPharmacy.name} • هاتف الدخول: <span className="font-mono font-bold" dir="ltr">{passwordModalPharmacy.phone || 'غير مسجل'}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPasswordModalPharmacy(null)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async e => {
                e.preventDefault();
                if (isSavingPharmPassword) return;
                setPharmacyPasswordFeedback(null);
                setIsSavingPharmPassword(true);
                try {
                  const res = await store.setPharmacyPassword(passwordModalPharmacy.pharmacyId, pharmacyPasswordInput);
                  if (res.success) {
                    setPharmacyPasswordFeedback({
                      type: 'success',
                      message: `تم حفظ كلمة المرور بنجاح. يمكن للصيدلية الدخول الآن برقم الهاتف (${passwordModalPharmacy.phone}) وكلمة المرور الجديدة.`
                    });
                    setPharmacyPasswordInput('');
                  } else {
                    setPharmacyPasswordFeedback({ type: 'error', message: res.error || 'تعذر حفظ كلمة المرور' });
                  }
                } finally {
                  setIsSavingPharmPassword(false);
                }
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1">كلمة المرور الجديدة (4 أحرف أو أرقام على الأقل):</label>
                <input
                  type="text"
                  value={pharmacyPasswordInput}
                  onChange={e => setPharmacyPasswordInput(e.target.value)}
                  placeholder="أدخل كلمة مرور للصيدلية..."
                  minLength={4}
                  required
                  dir="ltr"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-xs font-mono focus:outline-none focus:border-amber-600"
                />
              </div>

              {pharmacyPasswordFeedback && (
                <div className={`p-3 rounded-xl border text-xs font-bold ${
                  pharmacyPasswordFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}>
                  {pharmacyPasswordFeedback.message}
                </div>
              )}

              <div className="pt-1 flex items-center gap-2">
                <button
                  type="submit"
                  disabled={isSavingPharmPassword || pharmacyPasswordInput.trim().length < 4}
                  className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-xs cursor-pointer"
                >
                  {isSavingPharmPassword ? 'جاري الحفظ...' : 'حفظ كلمة المرور'}
                </button>
                <button
                  type="button"
                  onClick={() => setPasswordModalPharmacy(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Clear Orders / Transactions */}
      {showClearOrdersModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-rose-600 font-black">
                <div className="p-2 rounded-xl bg-rose-100 text-rose-600">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base text-slate-900 font-black">
                    تنظيف وحذف سجل المعاملات
                  </h3>
                  <p className="text-[11px] text-slate-500 font-normal">
                    إدارة وحذف الطلبات القديمة أو غير المرغوب فيها
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowClearOrdersModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-slate-600 leading-relaxed font-bold">
                اختر نوع المعاملات التي ترغب في مسحها وحذفها من المنصة:
              </p>

              <div className="space-y-2">
                <label className={`p-3 rounded-2xl border flex items-start gap-2.5 cursor-pointer transition-all ${
                  clearOrdersFilter === 'delivered_or_rejected'
                    ? 'bg-red-50/70 border-red-300 ring-1 ring-red-400'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                }`}>
                  <input
                    type="radio"
                    name="clearOrdersFilter"
                    checked={clearOrdersFilter === 'delivered_or_rejected'}
                    onChange={() => setClearOrdersFilter('delivered_or_rejected')}
                    className="mt-0.5 text-red-600 focus:ring-0"
                  />
                  <div>
                    <span className="font-black text-slate-900 block">
                      1. حذف المعاملات القديمة والمنتهية فقط (المكتملة والمرفوضة)
                    </span>
                    <span className="text-[11px] text-slate-500 block mt-0.5 leading-normal">
                      يحذف السجلات القديمة المنتهية، مع الإبقاء على الطلبات الجديدة والجارية قيد التوصيل.
                    </span>
                  </div>
                </label>

                <label className={`p-3 rounded-2xl border flex items-start gap-2.5 cursor-pointer transition-all ${
                  clearOrdersFilter === 'pending'
                    ? 'bg-amber-50/70 border-amber-300 ring-1 ring-amber-400'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                }`}>
                  <input
                    type="radio"
                    name="clearOrdersFilter"
                    checked={clearOrdersFilter === 'pending'}
                    onChange={() => setClearOrdersFilter('pending')}
                    className="mt-0.5 text-amber-600 focus:ring-0"
                  />
                  <div>
                    <span className="font-black text-amber-950 block">
                      2. حذف المعاملات والطلبات الجديدة فقط (قيد الانتظار)
                    </span>
                    <span className="text-[11px] text-amber-800 block mt-0.5 leading-normal">
                      يحذف الطلبات الجديدة التي ما زالت في الانتظار أو تم إنشاؤها للتجربة.
                    </span>
                  </div>
                </label>

                <label className={`p-3 rounded-2xl border flex items-start gap-2.5 cursor-pointer transition-all ${
                  clearOrdersFilter === 'all'
                    ? 'bg-rose-50/70 border-rose-300 ring-1 ring-rose-400'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                }`}>
                  <input
                    type="radio"
                    name="clearOrdersFilter"
                    checked={clearOrdersFilter === 'all'}
                    onChange={() => setClearOrdersFilter('all')}
                    className="mt-0.5 text-rose-600 focus:ring-0"
                  />
                  <div>
                    <span className="font-black text-rose-950 block">
                      3. مسح وحذف كافة المعاملات والطلبات (قديمة وجديدة تصفير كامل)
                    </span>
                    <span className="text-[11px] text-rose-800 block mt-0.5 leading-normal">
                      سيتم تفريغ سجل المعاملات بالكامل من المنصة وقاعدة البيانات.
                    </span>
                  </div>
                </label>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-[11px] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>هذا الإجراء نهائي وسيتم تحديث وحذف البيانات من السحابة وقاعدة البيانات مباشرة.</span>
              </div>

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  disabled={isDeletingOrder}
                  onClick={async () => {
                    if (onClearOrders) {
                      setIsDeletingOrder(true);
                      await onClearOrders(clearOrdersFilter);
                      setIsDeletingOrder(false);
                      setShowClearOrdersModal(false);
                    }
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-black text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isDeletingOrder ? 'جاري الحذف...' : 'تأكيد الحذف الآن'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowClearOrdersModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Clear All Registered Pharmacies (6369) */}
      {showClearAllModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-rose-600 font-black">
                <div className="p-2 rounded-xl bg-rose-100 text-rose-600">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base text-slate-900 font-black">
                    مسح وتفريغ الصيدليات المسجلة
                  </h3>
                  <p className="text-[11px] text-slate-500 font-normal">
                    حذف الصيدليات المسجلة من قاعدة البيانات والتطبيق
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowClearAllModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl space-y-1.5 text-rose-950">
                <p className="font-black text-sm">
                  تأكيد حذف وتفريغ جميع الصيدليات المسجلة ({pharmacies.length} صيدلية)
                </p>
                <p className="text-xs text-rose-800 leading-relaxed">
                  سيتم حذف بيانات الصيدليات وحسابات المستخدمين التابعة لها، وتصفير القائمة نهائياً من قاعدة بيانات السحابة وتطبيق سوق الأدوية.
                </p>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-[11px] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                <span>حساب مدير المنصة الرئيسي لن يتأثر وسيبقى متاحاً للدخول في أي وقت.</span>
              </div>

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  disabled={isClearingPharmacies}
                  onClick={async () => {
                    if (onClearAllPharmacies) {
                      setIsClearingPharmacies(true);
                      await onClearAllPharmacies();
                      setIsClearingPharmacies(false);
                      setShowClearAllModal(false);
                    }
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-black text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{isClearingPharmacies ? 'جاري المسخ والتفريغ...' : 'نعم، احذف جميع الصيدليات'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowClearAllModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Full Database Reset & Fresh Start */}
      {showResetDatabaseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-slate-900 font-black">
                <div className="p-2 rounded-xl bg-red-100 text-red-600">
                  <RefreshCw className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base text-slate-900 font-black">
                    تصفير قاعدة البيانات والبدء من جديد
                  </h3>
                  <p className="text-[11px] text-slate-500 font-normal">
                    مسح شامل لكافة الصيدليات، المعاملات، والعروض
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowResetDatabaseModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <p className="text-slate-700 font-bold leading-relaxed">
                هذا الإجراء ينفذ إعادة تهيئة شاملة لقاعدة البيانات والتطبيق:
              </p>

              <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 space-y-2 text-slate-700">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-red-600 shrink-0" />
                  <span>مسح وتفريغ الصيدليات المسجلة بالكامل (الـ 6369 صيدلية)</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-red-600 shrink-0" />
                  <span>مسح كافة المعاملات والطلبات القديمة والجديدة</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-red-600 shrink-0" />
                  <span>مسح أصناف الأدوية والعروض وسلات الشراء</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>الحفاظ على حساب المدير المعتمد للدخول والإدارة المباشرة</span>
                </div>
              </div>

              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-900 text-[11px] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                <span>سيتم تصفير كل شيء والبدء بنظام نظيف وجاهز للعمل فوراً.</span>
              </div>

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  disabled={isWipingDatabase}
                  onClick={async () => {
                    if (onResetAndWipeDatabase) {
                      setIsWipingDatabase(true);
                      await onResetAndWipeDatabase();
                      setIsWipingDatabase(false);
                      setShowResetDatabaseModal(false);
                    }
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-black text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 text-red-400 ${isWipingDatabase ? 'animate-spin' : ''}`} />
                  <span>{isWipingDatabase ? 'جاري تصفير قاعدة البيانات...' : 'تأكيد التصفير والبدء من جديد'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowResetDatabaseModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add / Edit Cosmetic */}
      {showAddCosmeticModal && (
        <CosmeticFormModal
          initialProduct={editingCosmetic}
          onClose={() => {
            setShowAddCosmeticModal(false);
            setEditingCosmetic(null);
          }}
          onSave={(itemData) => {
            if (editingCosmetic) {
              store.updateCosmeticProduct(editingCosmetic.id, itemData);
            } else {
              store.addCosmeticProduct(itemData);
            }
            setShowAddCosmeticModal(false);
            setEditingCosmetic(null);
          }}
        />
      )}

      {/* Modal: Warehouse Rejection */}
      {rejectionModalWarehouse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-rose-600" />
                رفض طلب تسجيل المستودع
              </h3>
              <button
                type="button"
                onClick={() => setRejectionModalWarehouse(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-slate-600 leading-relaxed">
                هل أنت متأكد من رفض تسجيل مستودع <strong>{rejectionModalWarehouse.name}</strong>؟ يرجى تحديد سبب الرفض:
              </p>
              <textarea
                value={whRejectionReasonInput}
                onChange={e => setWhRejectionReasonInput(e.target.value)}
                rows={3}
                className="w-full p-3 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-rose-500"
                placeholder="سبب الرفض..."
              />

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    if (onRejectWarehouse && rejectionModalWarehouse) {
                      onRejectWarehouse(rejectionModalWarehouse.id, whRejectionReasonInput);
                      setRejectionModalWarehouse(null);
                    }
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs shadow-xs transition-colors cursor-pointer"
                >
                  تأكيد رفض المستودع
                </button>
                <button
                  type="button"
                  onClick={() => setRejectionModalWarehouse(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Confirm Delete Warehouse */}
      {confirmDeleteWhId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900">تأكيد حذف المستودع</h3>
              <p className="text-xs text-slate-500 mt-1">
                هل أنت متأكد من حذف هذا المستودع وكافة أصنافه من التطبيق نهائياً؟
              </p>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (onDeleteWarehouse && confirmDeleteWhId) {
                    onDeleteWarehouse(confirmDeleteWhId);
                    setConfirmDeleteWhId(null);
                  }
                }}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs transition-colors cursor-pointer"
              >
                تأكيد الحذف
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteWhId(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Confirm Delete Cosmetic Product */}
      {confirmDeleteCosmetic && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl border border-slate-200 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900">تأكيد حذف مستحضر التجميل</h3>
              <p className="text-xs text-slate-500 mt-1">
                هل أنت متأكد من حذف <strong className="text-slate-800">{confirmDeleteCosmetic.name}</strong> نهائياً؟
              </p>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  store.deleteCosmeticProduct(confirmDeleteCosmetic.id);
                  setConfirmDeleteCosmetic(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs transition-colors cursor-pointer"
              >
                تأكيد الحذف
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteCosmetic(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Warehouse Form Modal (Add & Edit) */}
      {(showAddWarehouseModal || editingWarehouse) && (
        <WarehouseFormModal
          isOpen={showAddWarehouseModal || !!editingWarehouse}
          warehouseToEdit={editingWarehouse}
          onClose={() => {
            setShowAddWarehouseModal(false);
            setEditingWarehouse(null);
          }}
          onSave={data => {
            if (editingWarehouse && onUpdateWarehouse) {
              onUpdateWarehouse(editingWarehouse.id, data);
            } else if (onAddWarehouse) {
              onAddWarehouse(data);
            }
            setShowAddWarehouseModal(false);
            setEditingWarehouse(null);
          }}
        />
      )}

    </div>
  );
};

interface CosmeticFormModalProps {
  initialProduct: CosmeticProduct | null;
  onClose: () => void;
  onSave: (data: Omit<CosmeticProduct, 'id' | 'createdAt'>) => void;
}

const CosmeticFormModal: React.FC<CosmeticFormModalProps> = ({ initialProduct, onClose, onSave }) => {
  const [name, setName] = useState(initialProduct?.name || '');
  const [brand, setBrand] = useState(initialProduct?.brand || '');
  const [category, setCategory] = useState<'skin_care' | 'hair_care' | 'makeup' | 'fragrance'>(
    (initialProduct?.category as any) || 'skin_care'
  );
  const [sellingPrice, setSellingPrice] = useState(initialProduct?.sellingPrice || 350);
  const [originalPrice, setOriginalPrice] = useState(initialProduct?.originalPrice || 400);
  const [discount, setDiscount] = useState(initialProduct?.discount || 25);
  const [quantity, setQuantity] = useState(initialProduct?.quantity || 50);
  const [imageUrl, setImageUrl] = useState(
    initialProduct?.imageUrl || 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=500&auto=format&fit=crop&q=80'
  );
  const [description, setDescription] = useState(initialProduct?.description || '');

  const netPrice = Math.round((sellingPrice * (1 - (discount || 0) / 100)) * 10) / 10;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !brand.trim()) return;

    onSave({
      name: name.trim(),
      brand: brand.trim(),
      category,
      sellingPrice: Number(sellingPrice),
      originalPrice: Number(originalPrice),
      discount: Number(discount),
      netPrice,
      quantity: Number(quantity),
      imageUrl: imageUrl.trim(),
      description: description.trim(),
      status: Number(quantity) > 0 ? 'available' : 'out_of_stock',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150" dir="rtl">
      <div 
        className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-rose-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-xs">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900">
                {initialProduct ? 'تعديل صنف كوزماتكس' : 'إضافة صنف كوزماتكس جديد'}
              </h3>
              <p className="text-[11px] text-slate-500">
                توريد مباشر من المقر الإداري مع فاتورة معتمدة
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-200/60 text-slate-600 hover:text-slate-900 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 overflow-y-auto space-y-3.5 flex-1">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">اسم المستحضر التجاري *</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="مثال: لاروش بوزيه إيفاكلار جل 200 مل"
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-rose-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">البراند / الماركة *</label>
              <input
                type="text"
                value={brand}
                onChange={e => setBrand(e.target.value)}
                placeholder="La Roche-Posay, CeraVe..."
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-rose-500"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">القسم</label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-rose-500 bg-white"
              >
                <option value="skin_care">عناية بالبشرة</option>
                <option value="hair_care">عناية بالشعر</option>
                <option value="makeup">مكياج وتجميل</option>
                <option value="fragrance">عطور وعناية</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">سعر الجمهور</label>
              <input
                type="number"
                value={originalPrice}
                onChange={e => setOriginalPrice(Number(e.target.value))}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-rose-500"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">سعر البيع</label>
              <input
                type="number"
                value={sellingPrice}
                onChange={e => setSellingPrice(Number(e.target.value))}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-rose-500"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الخصم %</label>
              <input
                type="number"
                value={discount}
                onChange={e => setDiscount(Number(e.target.value))}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div className="p-3 bg-rose-50 rounded-2xl border border-rose-200 flex items-center justify-between text-xs">
            <span className="font-bold text-slate-700">سعر الجملة الصافي المحسوب:</span>
            <span className="text-base font-black text-rose-700 font-mono">{netPrice} ج.م</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الكمية المتاحة (المخزون)</label>
              <input
                type="number"
                value={quantity}
                onChange={e => setQuantity(Number(e.target.value))}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-rose-500"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">رابط صورة المستحضر</label>
              <input
                type="url"
                value={imageUrl}
                onChange={e => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">الوصف والمميزات</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              rows={2}
              placeholder="وصف المستحضر والفوائد وطريقة الاستعمال..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-rose-500"
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs shadow-xs transition-colors cursor-pointer"
            >
              {initialProduct ? 'حفظ التعديلات' : 'إضافة المستحضر الآن'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface WarehouseFormModalProps {
  isOpen: boolean;
  warehouseToEdit: Warehouse | null;
  onClose: () => void;
  onSave: (data: {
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
  }) => void;
}

const WarehouseFormModal: React.FC<WarehouseFormModalProps> = ({
  isOpen,
  warehouseToEdit,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(warehouseToEdit?.name || '');
  const [managerName, setManagerName] = useState('');
  const [phone, setPhone] = useState(warehouseToEdit?.phone || '');
  const [governorate, setGovernorate] = useState(warehouseToEdit?.governorate || 'القاهرة');
  const [area, setArea] = useState(warehouseToEdit?.area || '');
  const [address, setAddress] = useState(warehouseToEdit?.address || '');
  const [deliveryCoverage, setDeliveryCoverage] = useState(warehouseToEdit?.deliveryCoverage || 'القاهرة الكبرى والمحافظات المجاورة');
  const [minOrderValue, setMinOrderValue] = useState(warehouseToEdit?.minOrderValue || 500);
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<AccountStatus>(warehouseToEdit?.status || 'active');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;

    onSave({
      name: name.trim(),
      managerName: managerName.trim() || name.trim(),
      phone: phone.trim(),
      governorate,
      area: area.trim() || 'المنطقة الصناعية',
      address: address.trim() || 'المقر الرئيسي',
      deliveryCoverage: deliveryCoverage.trim() || 'القاهرة الكبرى',
      minOrderValue: Number(minOrderValue) || 500,
      ...(password.trim() ? { password: password.trim() } : {}),
      status,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150" dir="rtl">
      <div 
        className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-indigo-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900">
                {warehouseToEdit ? 'تعديل بيانات المستودع' : 'إضافة مستودع أدوية جديد'}
              </h3>
              <p className="text-[11px] text-slate-500">
                إدارة بيانات المستودع وحساب الدخول ونطاق التغطية
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-200/60 text-slate-600 hover:text-slate-900 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto space-y-3.5 flex-1">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">اسم المستودع التجاري *</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="مثال: مستودع فارما إكسبريس للأدوية"
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">اسم مدير المستودع</label>
              <input
                type="text"
                value={managerName}
                onChange={e => setManagerName(e.target.value)}
                placeholder="أ. محمود عبد العال"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">رقم هاتف / واتساب المستودع *</label>
              <input
                type="tel"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="01012345678"
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">المحافظة *</label>
              <select
                value={governorate}
                onChange={e => setGovernorate(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600 bg-white"
              >
                <option value="القاهرة">القاهرة</option>
                <option value="الجيزة">الجيزة</option>
                <option value="القليوبية">القليوبية</option>
                <option value="الإسكندرية">الإسكندرية</option>
                <option value="الشرقية">الشرقية</option>
                <option value="الغربية">الغربية</option>
                <option value="الدقهلية">الدقهلية</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">المنطقة / الحي *</label>
              <input
                type="text"
                value={area}
                onChange={e => setArea(e.target.value)}
                placeholder="المنطقة الصناعية، العبور، النزهة..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">العنوان التفصيلي ومقر المستودع</label>
            <input
              type="text"
              value={address}
              onChange={e => setAddress(e.target.value)}
              placeholder="شارع 15 متفرع من..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">نطاق التغطية والتوزيع</label>
              <input
                type="text"
                value={deliveryCoverage}
                onChange={e => setDeliveryCoverage(e.target.value)}
                placeholder="القاهرة والجيزة"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الحد الأدنى للطلب (ج.م)</label>
              <input
                type="number"
                value={minOrderValue}
                onChange={e => setMinOrderValue(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                {warehouseToEdit ? 'تغيير كلمة المرور (اختياري)' : 'تعيين كلمة مرور الحساب *'}
              </label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder={warehouseToEdit ? 'اتركه فارغاً للإبقاء عليها' : '6 أحرف على الأقل'}
                minLength={warehouseToEdit && !password ? undefined : 6}
                required={!warehouseToEdit}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">حالة تشغيل الحساب</label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value as AccountStatus)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600 bg-white"
              >
                <option value="active">مفعل ونشط (Active)</option>
                <option value="pending">قيد المراجعة (Pending)</option>
                <option value="disabled">معطل مؤقتاً (Disabled)</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-xs transition-colors cursor-pointer"
            >
              {warehouseToEdit ? 'حفظ تعديلات المستودع' : 'إضافة المستودع وتفعيله الآن'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
