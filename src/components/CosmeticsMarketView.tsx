import React, { useState, useMemo } from 'react';
import { 
  Sparkles, 
  Search, 
  Filter, 
  ShoppingBag, 
  Check, 
  ShieldCheck, 
  Truck, 
  Percent, 
  ChevronLeft, 
  X, 
  Package, 
  Building2, 
  Store, 
  ArrowRight,
  Info,
  CheckCircle2,
  Tag
} from 'lucide-react';
import { CosmeticProduct, User, Pharmacy, Warehouse } from '../types';
import { store } from '../services/marketplaceStore';

interface CosmeticsMarketViewProps {
  currentUser?: User;
  currentPharmacy?: Pharmacy;
  currentWarehouse?: Warehouse;
  onGoBack?: () => void;
  onOrderSuccess?: (orderId: string) => void;
}

export const CosmeticsMarketView: React.FC<CosmeticsMarketViewProps> = ({
  currentUser,
  currentPharmacy,
  currentWarehouse,
  onGoBack,
  onOrderSuccess,
}) => {
  const [cosmetics, setCosmetics] = useState<CosmeticProduct[]>(() => store.getCosmetics());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedBrand, setSelectedBrand] = useState<string>('all');

  // Order Modal State
  const [selectedProductForOrder, setSelectedProductForOrder] = useState<CosmeticProduct | null>(null);
  const [orderQuantity, setOrderQuantity] = useState<number>(5);
  const [orderNotes, setOrderNotes] = useState('');
  const [orderError, setOrderError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderCompletedModal, setOrderCompletedModal] = useState<{ orderId: string; total: number } | null>(null);

  // Subscribe to store updates
  React.useEffect(() => {
    const unsub = store.subscribe(() => {
      setCosmetics(store.getCosmetics());
    });
    return unsub;
  }, []);

  const categories = [
    { id: 'all', label: 'جميع المستحضرات' },
    { id: 'skin_care', label: 'عناية بالبشرة' },
    { id: 'hair_care', label: 'عناية بالشعر' },
    { id: 'makeup', label: 'مكياج وتجميل' },
    { id: 'fragrance', label: 'عطور وعناية' },
  ];

  const brands = useMemo(() => {
    const set = new Set<string>();
    cosmetics.forEach(c => {
      if (c.brand) set.add(c.brand);
    });
    return ['all', ...Array.from(set)];
  }, [cosmetics]);

  const filteredProducts = useMemo(() => {
    return cosmetics.filter(prod => {
      if (selectedCategory !== 'all' && prod.category !== selectedCategory) {
        return false;
      }
      if (selectedBrand !== 'all' && prod.brand !== selectedBrand) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = prod.name.toLowerCase().includes(q);
        const matchesBrand = prod.brand.toLowerCase().includes(q);
        const matchesDesc = (prod.description || '').toLowerCase().includes(q);
        if (!matchesName && !matchesBrand && !matchesDesc) return false;
      }
      return true;
    });
  }, [cosmetics, selectedCategory, selectedBrand, searchQuery]);

  const handleOpenOrder = (prod: CosmeticProduct) => {
    setSelectedProductForOrder(prod);
    setOrderQuantity(Math.min(5, prod.quantity || 1));
    setOrderNotes('');
    setOrderError('');
  };

  const handleConfirmOrder = () => {
    if (!selectedProductForOrder) return;
    if (!currentUser) {
      setOrderError('لا يمكن إرسال الطلب بدون تسجيل الدخول بحساب صيدلية أو مخزن معتمد.');
      return;
    }
    setOrderError('');
    setIsSubmitting(true);

    const buyerName = currentPharmacy?.name || currentWarehouse?.name || currentUser.name;
    const buyerPhone = currentPharmacy?.phone || currentWarehouse?.phone || currentUser.phone;
    const buyerAddress = currentPharmacy?.address || currentWarehouse?.address || currentUser.address || 'القاهرة';
    const buyerId = currentPharmacy?.pharmacyId || currentWarehouse?.id || currentUser.userId;
    const buyerRole = currentUser.role === 'warehouse' ? 'warehouse' : 'pharmacy';

    const res = store.createCosmeticsOrder({
      buyerId,
      buyerName,
      buyerPhone,
      buyerAddress,
      buyerRole,
      items: [
        {
          product: selectedProductForOrder,
          quantity: orderQuantity
        }
      ],
      notes: orderNotes
    });

    setIsSubmitting(false);

    if (res.success && res.order) {
      setOrderCompletedModal({
        orderId: res.order.orderId,
        total: res.order.total
      });
      setSelectedProductForOrder(null);
      if (onOrderSuccess) {
        onOrderSuccess(res.order.orderId);
      }
    } else {
      setOrderError(res.error || 'تعذر تسجيل طلب الكوزماتكس، يرجى المحاولة مرة أخرى.');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 pb-28 md:pb-16 max-w-6xl mx-auto px-1 sm:px-2 select-none" dir="rtl">
      
      {/* 1. Header Banner */}
      <div className="bg-gradient-to-l from-rose-950 via-purple-950 to-slate-950 rounded-3xl p-5 sm:p-7 text-white shadow-xl relative overflow-hidden border border-rose-900/40">
        <div className="absolute top-0 left-0 w-96 h-96 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-0 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-400/30 text-rose-300 text-xs font-black mb-2 shadow-xs">
              <Sparkles className="w-3.5 h-3.5 text-rose-400" />
              <span>قسم الكوزماتكس والتجميل المعتمد</span>
            </div>
            <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight">
              سوق مستحضرات التجميل والعناية الشخصية
            </h1>
            <p className="text-xs sm:text-sm text-rose-200/90 mt-1 max-w-xl font-medium leading-relaxed">
              أصناف أصلية ومستوردة 100% مباشرة من الإدارة مع خصومات جملة حصرية وفواتير ضريبية معتمدة لكل من الصيدليات والمخازن.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="bg-white/10 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-white/15 text-center">
              <div className="text-[10px] text-rose-200 font-bold">الأصناف المتوفرة</div>
              <div className="text-lg font-black text-white font-mono">{cosmetics.length} صنف</div>
            </div>
            <div className="bg-white/10 backdrop-blur-md px-3.5 py-2 rounded-2xl border border-white/15 text-center">
              <div className="text-[10px] text-rose-200 font-bold">خصم الجملة حتى</div>
              <div className="text-lg font-black text-emerald-300 font-mono">35%</div>
            </div>
            {onGoBack && (
              <button
                type="button"
                onClick={onGoBack}
                className="px-4 py-2.5 rounded-2xl bg-white text-slate-900 font-black text-xs hover:bg-rose-50 transition-all cursor-pointer flex items-center gap-1.5 shadow-sm"
              >
                <span>رجوع للرئيسية</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Admin guarantee note */}
        <div className="relative z-10 mt-4 pt-3 border-t border-white/10 flex flex-wrap items-center gap-4 text-xs text-rose-200/80">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>منتجات أصلية معتمدة 100%</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Truck className="w-4 h-4 text-sky-400" />
            <span>شحن مباشر وتوصيل خلال 24 ساعة</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Percent className="w-4 h-4 text-amber-400" />
            <span>فواتير معتمدة وهدايا بونص تجارية</span>
          </div>
        </div>
      </div>

      {/* 2. Filters & Search */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/80 shadow-xs space-y-3.5">
        <div className="flex flex-col sm:flex-row items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="ابحث عن مستحضر، براند (لاروش، سيرافي، بيوديرما...)"
              className="w-full pr-10 pl-3 py-2.5 rounded-2xl border border-slate-200 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/10 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Category Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 scrollbar-none">
            {categories.map(cat => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {/* Brand filters */}
        {brands.length > 2 && (
          <div className="flex items-center gap-2 pt-2 border-t border-slate-100 overflow-x-auto pb-1 scrollbar-none">
            <span className="text-[11px] font-bold text-slate-400 shrink-0 flex items-center gap-1">
              <Tag className="w-3 h-3" />
              الماركات:
            </span>
            {brands.map(b => (
              <button
                key={b}
                type="button"
                onClick={() => setSelectedBrand(b)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer shrink-0 ${
                  selectedBrand === b
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-50 text-slate-600 border border-slate-200/60 hover:bg-slate-100'
                }`}
              >
                {b === 'all' ? 'جميع الماركات' : b}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 3. Products Grid */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 text-center border border-slate-200/80 shadow-xs space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-200 text-rose-500 flex items-center justify-center mx-auto">
            <Sparkles className="w-7 h-7" />
          </div>
          <h3 className="text-base font-black text-slate-900">لا توجد مستحضرات تجميل مطابقة</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            جرب تغيير كلمات البحث أو اختيار ماركة أخرى، أو تصفح جميع المستحضرات المتوفرة.
          </p>
          <button
            type="button"
            onClick={() => { setSearchQuery(''); setSelectedCategory('all'); setSelectedBrand('all'); }}
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors cursor-pointer"
          >
            عرض جميع المنتجات
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {filteredProducts.map(prod => {
            const hasStock = prod.quantity > 0;
            return (
              <div
                key={prod.id}
                className="bg-white rounded-3xl border border-slate-200/90 shadow-2xs hover:shadow-md transition-all overflow-hidden flex flex-col justify-between group"
              >
                {/* Image & Badges */}
                <div className="relative h-44 sm:h-48 bg-slate-100 overflow-hidden">
                  <img
                    src={prod.imageUrl}
                    alt={prod.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                  <div className="absolute top-2.5 right-2.5 flex flex-col gap-1">
                    <span className="px-2.5 py-1 rounded-xl bg-rose-600 text-white text-[10.5px] font-black shadow-xs">
                      {prod.brand}
                    </span>
                    {prod.discount > 0 && (
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black shadow-xs">
                        خصم {prod.discount}%
                      </span>
                    )}
                  </div>

                  <div className="absolute bottom-2 left-2.5 px-2 py-0.5 rounded-lg bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-bold">
                    {hasStock ? `متوفر: ${prod.quantity} قطعة` : 'نفذت الكمية'}
                  </div>
                </div>

                {/* Body Content */}
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <h3 className="text-sm font-black text-slate-900 group-hover:text-rose-700 transition-colors line-clamp-2 leading-snug">
                      {prod.name}
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                      {prod.description}
                    </p>
                  </div>

                  {/* Pricing Box */}
                  <div className="p-2.5 rounded-2xl bg-rose-50/60 border border-rose-100 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] font-bold text-slate-400">سعر الجمهور:</div>
                      <div className="text-xs text-slate-400 line-through font-mono">
                        {prod.originalPrice} ج.م
                      </div>
                    </div>

                    <div className="text-left">
                      <div className="text-[10px] font-bold text-rose-700">سعر الجملة الصافي:</div>
                      <div className="text-base font-black text-rose-700 font-mono">
                        {prod.netPrice} ج.م
                      </div>
                    </div>
                  </div>

                  {/* Order Button */}
                  <button
                    type="button"
                    onClick={() => handleOpenOrder(prod)}
                    disabled={!hasStock}
                    className={`w-full py-2.5 rounded-2xl text-xs font-black flex items-center justify-center gap-1.5 transition-all shadow-xs cursor-pointer ${
                      hasStock 
                        ? 'bg-rose-600 hover:bg-rose-700 text-white' 
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>طلب توريد فوري</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. Order Confirmation Modal */}
      {selectedProductForOrder && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150" dir="rtl">
          <div 
            className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 my-auto animate-in zoom-in-95 duration-150"
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-100 bg-rose-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-xs">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900">
                    تأكيد طلب مستحضرات تجميل
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    توريد مباشر من المقر الإداري مع فاتورة معتمدة
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProductForOrder(null)}
                className="w-8 h-8 rounded-full bg-slate-200/60 text-slate-600 hover:text-slate-900 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-5 space-y-4">
              {/* Product Preview */}
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                <img
                  src={selectedProductForOrder.imageUrl}
                  alt={selectedProductForOrder.name}
                  className="w-14 h-14 rounded-xl object-cover shrink-0 border border-slate-200"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold text-rose-600">
                    {selectedProductForOrder.brand}
                  </div>
                  <div className="text-xs font-black text-slate-900 truncate">
                    {selectedProductForOrder.name}
                  </div>
                  <div className="text-xs font-bold text-slate-600 mt-0.5 font-mono">
                    سعر الجملة: {selectedProductForOrder.netPrice} ج.م للقطعة
                  </div>
                </div>
              </div>

              {/* Quantity Selector */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1.5">
                  الكمية المطلوبة (بالقطعة):
                </label>
                <div className="flex items-center gap-3">
                  <div className="flex items-center border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setOrderQuantity(q => Math.max(1, q - 1))}
                      className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-black cursor-pointer transition-colors"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      value={orderQuantity}
                      onChange={e => {
                        const val = parseInt(e.target.value) || 1;
                        setOrderQuantity(Math.min(selectedProductForOrder.quantity, Math.max(1, val)));
                      }}
                      className="w-16 text-center text-xs font-bold font-mono focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setOrderQuantity(q => Math.min(selectedProductForOrder.quantity, q + 1))}
                      className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-black cursor-pointer transition-colors"
                    >
                      +
                    </button>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    المتاح بالمخزن المركزي: <strong className="font-mono text-slate-800">{selectedProductForOrder.quantity}</strong>
                  </span>
                </div>
              </div>

              {/* Buyer Destination Info */}
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs space-y-1">
                <div className="text-[10.5px] font-bold text-slate-400">جهة الاستلام:</div>
                <div className="font-bold text-slate-800">
                  {currentPharmacy?.name || currentWarehouse?.name || currentUser?.name}
                </div>
                <div className="text-[11px] text-slate-500">
                  العنوان: {currentPharmacy?.address || currentWarehouse?.address || currentUser?.address || 'العنوان المسجل'}
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  ملاحظات إضافية على الطلب (اختياري):
                </label>
                <input
                  type="text"
                  value={orderNotes}
                  onChange={e => setOrderNotes(e.target.value)}
                  placeholder="مثال: يرجى إرسال فاتورة ضريبية أصلية ورقية مع المندوب"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-rose-500"
                />
              </div>

              {/* Total Calculation */}
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-between">
                <span className="text-xs font-black text-rose-950">إجمالي فاتورة الكوزماتكس:</span>
                <span className="text-lg font-black text-rose-700 font-mono">
                  {(selectedProductForOrder.netPrice * orderQuantity).toLocaleString()} ج.م
                </span>
              </div>

              {orderError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
                  {orderError}
                </div>
              )}

              {/* Submit Buttons */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedProductForOrder(null)}
                  className="py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 font-bold text-xs transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={handleConfirmOrder}
                  disabled={isSubmitting}
                  className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'جاري الإرسال...' : 'إرسال الطلب للإدارة'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Order Completed Modal */}
      {orderCompletedModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150" dir="rtl">
          <div 
            className="bg-white rounded-3xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-150"
            onClick={e => e.stopPropagation()}
          >
            <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-black text-slate-900">
                تم تسجيل طلب الكوزماتكس بنجاح!
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                رقم الطلب: <span className="font-mono font-bold text-rose-700">{orderCompletedModal.orderId}</span>
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                سيقوم المقر الإداري بتجهيز الأصناف وتصدير الفاتورة وشحنها مباشرة إليكم.
              </p>
            </div>

            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 text-xs">
              <span className="text-slate-500">إجمالي الفاتورة: </span>
              <strong className="text-emerald-700 font-mono font-black">{orderCompletedModal.total.toLocaleString()} ج.م</strong>
            </div>

            <button
              type="button"
              onClick={() => setOrderCompletedModal(null)}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors cursor-pointer"
            >
              حسناً، متابعة التسوق
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
