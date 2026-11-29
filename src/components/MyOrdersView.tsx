import React, { useState } from 'react';
import { 
  ClipboardList, 
  Building2, 
  Clock, 
  Truck, 
  CheckCircle2, 
  XCircle, 
  Package, 
  Calendar, 
  AlertCircle, 
  MapPin, 
  ShieldCheck,
  FileText,
  RotateCcw,
  X,
  ChevronRight,
  ExternalLink,
  Phone,
  Store,
  Navigation
} from 'lucide-react';
import { Order, OrderStatus, Pharmacy } from '../types';

interface MyOrdersViewProps {
  orders: Order[];
  currentPharmacy?: Pharmacy;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  onRetryOrgaIntegration?: (orderId: string) => Promise<{ success: boolean; message: string }>;
  onGoBack?: () => void;
  initialFlowType?: 'purchases' | 'sales';
}

type OrderTabFilter = 'all' | 'pending' | 'confirmed' | 'processing' | 'shipping' | 'completed' | 'cancelled';

export const MyOrdersView: React.FC<MyOrdersViewProps> = ({
  orders,
  currentPharmacy,
  onOpenAuth,
  onRetryOrgaIntegration,
  onGoBack,
  initialFlowType = 'purchases',
}) => {
  const [activeStatusTab, setActiveStatusTab] = useState<OrderTabFilter>('all');
  const [selectedOrderForDetails, setSelectedOrderForDetails] = useState<Order | null>(null);
  const [retryingOrderId, setRetryingOrderId] = useState<string | null>(null);
  const [orderFlowType, setOrderFlowType] = useState<'purchases' | 'sales'>(initialFlowType);

  React.useEffect(() => {
    if (initialFlowType) {
      setOrderFlowType(initialFlowType);
    }
  }, [initialFlowType]);

  // Mobile Back Button Support when order modal is open
  React.useEffect(() => {
    if (!selectedOrderForDetails) return;
    const handlePop = () => {
      setSelectedOrderForDetails(null);
    };
    window.history.pushState({ type: 'modal', name: 'order-details' }, '');
    window.addEventListener('popstate', handlePop);
    return () => {
      window.removeEventListener('popstate', handlePop);
    };
  }, [selectedOrderForDetails]);

  const handleCloseDetails = () => {
    if (window.history.state && window.history.state.name === 'order-details') {
      window.history.back();
    } else {
      setSelectedOrderForDetails(null);
    }
  };

  if (!currentPharmacy) {
    return (
      <div className="p-8 sm:p-12 text-center bg-white rounded-3xl border border-slate-100 text-slate-700 max-w-lg mx-auto space-y-4 my-8 shadow-xs" dir="rtl">
        <div className="w-16 h-16 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mx-auto">
          <ClipboardList className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-slate-900">سجل طلبات ومشتريات الصيدلية</h2>
        <p className="text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
          لمتابعة حالة طلبياتك وفواتير التوريد من المخازن، يرجى تسجيل الدخول بحساب صيدلية.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => onOpenAuth?.('register')}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition-colors shadow-xs cursor-pointer"
          >
            تسجيل صيدلية جديدة
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth?.('login')}
            className="w-full sm:w-auto px-6 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
          >
            تسجيل الدخول
          </button>
        </div>
      </div>
    );
  }

  // Purchases made by this pharmacy (Buyer)
  const myPurchases = orders.filter(o => o.buyerPharmacyId === currentPharmacy.pharmacyId);
  // Sales orders received by this pharmacy as seller (Seller)
  const mySales = orders.filter(o => o.sellerPharmacyId === currentPharmacy.pharmacyId);

  const activeOrderList = orderFlowType === 'purchases' ? myPurchases : mySales;

  // Tabs list matching requirement 13:
  // الكل - قيد المراجعة - مقبول - جاري التجهيز - تم الشحن - مكتمل - ملغي
  const tabs: { id: OrderTabFilter; label: string }[] = [
    { id: 'all', label: 'الكل' },
    { id: 'pending', label: 'قيد المراجعة' },
    { id: 'confirmed', label: 'مقبول' },
    { id: 'processing', label: 'جاري التجهيز' },
    { id: 'shipping', label: 'تم الشحن' },
    { id: 'completed', label: 'مكتمل' },
    { id: 'cancelled', label: 'ملغي' },
  ];

  const matchesStatus = (status: OrderStatus, filter: OrderTabFilter): boolean => {
    if (filter === 'all') return true;
    if (filter === 'pending') return status === 'pending' || status === 'received';
    if (filter === 'confirmed') return status === 'confirmed';
    if (filter === 'processing') return status === 'processing' || status === 'invoiced';
    if (filter === 'shipping') return status === 'shipping';
    if (filter === 'completed') return status === 'completed' || status === 'delivered';
    if (filter === 'cancelled') return status === 'cancelled' || status === 'rejected' || status === 'error';
    return true;
  };

  const filteredOrders = activeOrderList.filter(o => matchesStatus(o.status, activeStatusTab));

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'pending':
      case 'received':
        return { label: 'قيد المراجعة', bg: 'bg-amber-50 text-amber-700 border-amber-200' };
      case 'confirmed':
        return { label: 'مقبول', bg: 'bg-blue-50 text-blue-700 border-blue-200' };
      case 'processing':
      case 'invoiced':
        return { label: 'جاري التجهيز', bg: 'bg-purple-50 text-purple-700 border-purple-200' };
      case 'shipping':
        return { label: 'تم الشحن', bg: 'bg-teal-50 text-teal-700 border-teal-200' };
      case 'completed':
      case 'delivered':
        return { label: 'مكتمل', bg: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
      case 'cancelled':
      case 'rejected':
      case 'error':
        return { label: 'ملغي', bg: 'bg-rose-50 text-rose-700 border-rose-200' };
      default:
        return { label: status, bg: 'bg-slate-50 text-slate-700 border-slate-200' };
    }
  };

  const formatDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('ar-EG', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateStr;
    }
  };

  const handleRetry = async (orderId: string) => {
    if (!onRetryOrgaIntegration) return;
    setRetryingOrderId(orderId);
    try {
      await onRetryOrgaIntegration(orderId);
    } finally {
      setRetryingOrderId(null);
    }
  };

  return (
    <div className="space-y-4 max-w-2xl mx-auto pb-24 md:pb-12" dir="rtl">
      
      {/* Top Title & Summary */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onGoBack ? onGoBack() : window.history.back()}
            className="p-1.5 -mr-1.5 text-slate-500 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition-colors cursor-pointer"
            aria-label="رجوع"
            title="رجوع"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-slate-900">سجل الطلبات والمعاملات</h1>
            <p className="text-xs text-slate-500 mt-0.5">متابعة مشتريات الصيدلية وطلبات التوريد الواردة</p>
          </div>
        </div>
        <div className="text-xs font-bold text-purple-700 bg-purple-50 px-3 py-1 rounded-xl border border-purple-200/80 font-mono">
          {activeOrderList.length} طلبات
        </div>
      </div>

      {/* Segmented Control: مشترياتي (من المخازن والصيدليات) vs مبيعاتي من الرواكد */}
      <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-2xl border border-slate-200 text-xs font-black">
        <button
          type="button"
          onClick={() => { setOrderFlowType('purchases'); setActiveStatusTab('all'); }}
          className={`py-2 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
            orderFlowType === 'purchases'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          <span>مشترياتي ({myPurchases.length})</span>
        </button>

        <button
          type="button"
          onClick={() => { setOrderFlowType('sales'); setActiveStatusTab('all'); }}
          className={`py-2 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
            orderFlowType === 'sales'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Store className="w-4 h-4" />
          <span>مبيعاتي الواردة ({mySales.length})</span>
        </button>
      </div>

      {/* Tabs Row: الكل - قيد المراجعة - مقبول - جاري التجهيز - تم الشحن - مكتمل - ملغي */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar -mx-1 px-1">
        {tabs.map(tab => {
          const isActive = activeStatusTab === tab.id;
          const count = tab.id === 'all' 
            ? activeOrderList.length 
            : activeOrderList.filter(o => matchesStatus(o.status, tab.id)).length;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveStatusTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ${
                isActive
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200/80 hover:border-purple-300'
              }`}
            >
              <span>{tab.label}</span>
              {count > 0 && (
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Orders List */}
      <div className="space-y-3">
        {filteredOrders.length === 0 ? (
          <div className="p-8 text-center bg-white rounded-2xl border border-slate-100 text-slate-400">
            <ClipboardList className="w-10 h-10 mx-auto text-slate-300 stroke-[1.5] mb-2" />
            <p className="text-sm font-bold text-slate-700">لا توجد طلبات في هذا القسم</p>
            <p className="text-xs text-slate-400 mt-1">تصفح أصناف الأدوية وقارن الأسعار لإتمام طلباتك.</p>
          </div>
        ) : (
          filteredOrders.map(order => {
            const statusInfo = getStatusBadge(order.status);
            const totalQty = order.items.reduce((acc, curr) => acc + curr.quantity, 0);
            const vendorName = order.warehouseName || order.sellerPharmacyName || 'مخزن معتمد';

            return (
              <div
                key={order.orderId}
                className="p-4 rounded-2xl bg-white border border-slate-100 shadow-[0_2px_10px_rgba(0,0,0,0.02)] hover:shadow-md transition-all space-y-3"
              >
                {/* Header line: Order # & Status Badge */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-black text-slate-900 bg-slate-100 px-2 py-0.5 rounded-lg">
                      طلب #{order.orderId.slice(-6).toUpperCase()}
                    </span>
                    <span className="text-xs text-slate-400 font-sans">
                      {formatDate(order.createdAt)}
                    </span>
                  </div>

                  <span className={`text-xs font-bold px-2.5 py-0.5 rounded-lg border ${statusInfo.bg}`}>
                    {statusInfo.label}
                  </span>
                </div>

                {/* Distributor & Items Details */}
                <div className="flex items-center justify-between text-xs pt-1">
                  <div className="flex items-center gap-1.5 font-bold text-slate-800">
                    <Building2 className="w-4 h-4 text-purple-600 shrink-0" />
                    <span>{vendorName}</span>
                  </div>

                  <span className="text-slate-500">
                    {order.items.length} أصناف • <strong className="text-slate-700 font-mono">{totalQty}</strong> قطعة
                  </span>
                </div>

                {/* Quick Info if Confirmed: Direct pickup from seller */}
                {['confirmed', 'processing', 'shipping', 'delivered', 'completed', 'invoiced'].includes(order.status) && (
                  <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-100 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 text-emerald-950 font-bold truncate">
                      <Store className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate">
                        {currentPharmacy?.pharmacyId === order.buyerPharmacyId 
                          ? `الاستلام من: ${order.sellerPharmacyName} (${order.sellerAddress || order.sellerGovernorate || ''})`
                          : `المشتري: ${order.buyerPharmacyName} (${order.buyerAddress || order.buyerGovernorate || ''})`}
                      </span>
                    </div>

                    {((currentPharmacy?.pharmacyId === order.buyerPharmacyId ? order.sellerPhone : order.buyerPhone)) && (
                      <a
                        href={`tel:${currentPharmacy?.pharmacyId === order.buyerPharmacyId ? order.sellerPhone : order.buyerPhone}`}
                        onClick={e => e.stopPropagation()}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-mono text-[11px] font-bold shrink-0 flex items-center gap-1 shadow-xs"
                      >
                        <Phone className="w-3 h-3" />
                        <span>اتصال</span>
                      </a>
                    )}
                  </div>
                )}

                {/* Pricing & Action button */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <div className="flex items-baseline gap-1">
                    <span className="text-xs text-slate-500">الإجمالي:</span>
                    <span className="text-base font-black text-purple-700 font-mono">
                      {(order.total || order.netTotal || 0).toFixed(2)}
                    </span>
                    <span className="text-xs text-slate-500">ج.م</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedOrderForDetails(order)}
                    className="px-3.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <span>عرض الطلب</span>
                    <ChevronRight className="w-3.5 h-3.5 rotate-180" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Order Details Modal (Section 14) */}
      {selectedOrderForDetails && (
        <div 
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
          dir="rtl"
        >
          <div className="fixed inset-0" onClick={handleCloseDetails} />

          <div 
            className="relative z-10 bg-white rounded-t-3xl sm:rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]"
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-100 bg-white flex items-center justify-between shrink-0">
              <div>
                <h2 className="text-sm sm:text-base font-black text-slate-900">
                  تفاصيل الطلب #{selectedOrderForDetails.orderId.slice(-6).toUpperCase()}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {formatDate(selectedOrderForDetails.createdAt)}
                </p>
              </div>

              <button
                type="button"
                onClick={handleCloseDetails}
                className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
              
              {/* Status and Distributor Card */}
              <div className="p-3.5 rounded-2xl bg-purple-50/50 border border-purple-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="font-black text-xs sm:text-sm text-slate-900 block">
                      {selectedOrderForDetails.warehouseName || selectedOrderForDetails.sellerPharmacyName}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {selectedOrderForDetails.sourceType === 'warehouse' ? 'مستودع أدوية معتمد' : 'صيدلية شريكة (سوق الرواكد)'}
                    </span>
                  </div>
                </div>

                <span className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${getStatusBadge(selectedOrderForDetails.status).bg}`}>
                  {getStatusBadge(selectedOrderForDetails.status).label}
                </span>
              </div>

              {/* Requirement #1: Direct Contact & Pickup info when Order is Confirmed/Delivered */}
              {(() => {
                const isConfirmedOrBeyond = ['confirmed', 'processing', 'shipping', 'delivered', 'completed', 'invoiced'].includes(selectedOrderForDetails.status);
                const isPharmacyExchange = selectedOrderForDetails.sourceType !== 'warehouse';
                
                if (!isConfirmedOrBeyond) return null;

                const isCurrentPharmacyBuyer = currentPharmacy?.pharmacyId === selectedOrderForDetails.buyerPharmacyId;
                const otherPartyTitle = isCurrentPharmacyBuyer ? 'بيانات الصيدلية البائعة (مكان استلام الطلب)' : 'بيانات الصيدلية المشترية (المستلم)';
                const otherPartyName = isCurrentPharmacyBuyer ? selectedOrderForDetails.sellerPharmacyName : selectedOrderForDetails.buyerPharmacyName;
                const otherPartyPhone = isCurrentPharmacyBuyer ? selectedOrderForDetails.sellerPhone : selectedOrderForDetails.buyerPhone;
                const otherPartyAddress = isCurrentPharmacyBuyer 
                  ? (selectedOrderForDetails.sellerAddress || `${selectedOrderForDetails.sellerGovernorate || ''} - ${selectedOrderForDetails.sellerArea || ''}`)
                  : (selectedOrderForDetails.buyerAddress || `${selectedOrderForDetails.buyerGovernorate || ''} - ${selectedOrderForDetails.buyerArea || ''}`);

                return (
                  <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/90 space-y-3 animate-in fade-in duration-200">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-xl bg-emerald-600 text-white shadow-xs">
                          <CheckCircle2 className="w-4 h-4" />
                        </div>
                        <div>
                          <h4 className="text-xs font-black text-emerald-950">
                            تم اعتماد الطلب من الإدارة ✅
                          </h4>
                          <span className="text-[10px] text-emerald-700 font-bold block">
                            {isPharmacyExchange 
                              ? (isCurrentPharmacyBuyer ? 'يمكنك التوجه واستلام الأوردر بنفسك من الصيدلية البائعة' : 'المشتري سيتوجه إليك لاستلام الأوردر')
                              : 'طلب معتمد ومسجل رسمياً'}
                          </span>
                        </div>
                      </div>

                      {otherPartyPhone && (
                        <a
                          href={`tel:${otherPartyPhone}`}
                          className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>اتصال</span>
                        </a>
                      )}
                    </div>

                    <div className="p-3 bg-white rounded-xl border border-emerald-100 space-y-2 text-xs">
                      <div className="font-bold text-slate-800 text-[11px] text-emerald-800 border-b border-emerald-50 pb-1 flex items-center gap-1.5">
                        <Store className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{otherPartyTitle}</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700">
                        <div>
                          <span className="text-[11px] text-slate-400 block">اسم الصيدلية:</span>
                          <span className="font-black text-slate-900">{otherPartyName}</span>
                        </div>

                        <div>
                          <span className="text-[11px] text-slate-400 block">رقم الهاتف للتواصل:</span>
                          <a href={`tel:${otherPartyPhone}`} className="font-bold text-emerald-700 font-mono underline hover:text-emerald-800" dir="ltr">
                            {otherPartyPhone}
                          </a>
                        </div>
                      </div>

                      {otherPartyAddress && (
                        <div className="pt-1 border-t border-slate-100 flex items-start gap-1.5 text-slate-700">
                          <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                          <div>
                            <span className="text-[11px] text-slate-400 block">العنوان الدقيق للاستلام:</span>
                            <span className="font-bold text-slate-900 leading-relaxed">{otherPartyAddress}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Items List */}
              <div className="space-y-2">
                <h3 className="text-xs font-black text-slate-900">الأصناف المطلوبة ({selectedOrderForDetails.items.length})</h3>
                <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl p-2 bg-slate-50/40">
                  {selectedOrderForDetails.items.map(item => (
                    <div key={item.productId} className="py-2.5 px-2 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-bold text-slate-900">{item.name}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {item.quantity} وحدة × {item.unitPrice.toFixed(2)} ج.م
                        </div>
                      </div>
                      <span className="font-mono font-black text-slate-900">
                        {item.totalPrice.toFixed(2)} ج.م
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Delivery notes if any */}
              {selectedOrderForDetails.deliveryNotes && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                  <span className="font-bold text-slate-700 block mb-0.5">ملاحظات التوصيل:</span>
                  <span className="text-slate-600">{selectedOrderForDetails.deliveryNotes}</span>
                </div>
              )}

              {/* Financial summary */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-slate-500">
                  <span>المجموع الصافي:</span>
                  <span className="font-mono">{(selectedOrderForDetails.netTotal || selectedOrderForDetails.total || 0).toFixed(2)} ج.م</span>
                </div>
                <div className="flex items-center justify-between text-slate-500">
                  <span>رسوم التوصيل:</span>
                  <span className="text-emerald-600 font-bold">مجاني</span>
                </div>
                <div className="flex items-center justify-between text-sm font-black text-slate-900 pt-2 border-t border-slate-200">
                  <span>إجمالي الفاتورة:</span>
                  <span className="text-base text-purple-700 font-mono">
                    {(selectedOrderForDetails.total || selectedOrderForDetails.netTotal || 0).toFixed(2)} ج.م
                  </span>
                </div>
              </div>

            </div>

            {/* Modal Footer */}
            <div className="p-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between shrink-0">
              {onRetryOrgaIntegration && selectedOrderForDetails.integrationStatus === 'error' && (
                <button
                  type="button"
                  onClick={() => handleRetry(selectedOrderForDetails.orderId)}
                  disabled={retryingOrderId === selectedOrderForDetails.orderId}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>إعادة المزامنة مع ERP</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleCloseDetails}
                className="mr-auto px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-black transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
