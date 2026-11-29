import React, { useState, useMemo } from 'react';
import { 
  Store, 
  Search, 
  MapPin, 
  Phone, 
  Coins, 
  CheckCircle2, 
  AlertCircle, 
  Truck, 
  X, 
  Building2, 
  Percent, 
  Tag, 
  Clock, 
  Calendar,
  Sparkles,
  ChevronLeft,
  ArrowRight
} from 'lucide-react';
import { Product, Warehouse, Order } from '../types';
import { store } from '../services/marketplaceStore';

interface WarehouseBuyPharmacyViewProps {
  warehouse: Warehouse;
  products: Product[];
  onOrderCreated?: (order: Order) => void;
  onGoToHome?: () => void;
}

export const WarehouseBuyPharmacyView: React.FC<WarehouseBuyPharmacyViewProps> = ({
  warehouse,
  products,
  onOrderCreated,
  onGoToHome,
}) => {
  const [search, setSearch] = useState('');
  const [selectedGov, setSelectedGov] = useState<string>('all');
  const [selectedDiscountFilter, setSelectedDiscountFilter] = useState<'all' | 'high_discount' | 'stagnant'>('all');
  
  // Rep cash modal
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [purchaseQty, setPurchaseQty] = useState<number>(1);
  const [repName, setRepName] = useState('أحمد فؤاد (مندوب التوزيع)');
  const [repPhone, setRepPhone] = useState('01012345678');
  const [deliveryNotes, setDeliveryNotes] = useState('الاستلام غداً من الساعة 10 ص حتى 2 م');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Available governorates
  const governorates = useMemo(() => {
    const set = new Set<string>();
    products.forEach(p => {
      if (p.sellerGovernorate) set.add(p.sellerGovernorate.trim());
    });
    return Array.from(set);
  }, [products]);

  // Filter products
  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      if (p.status !== 'available' || p.quantity <= 0) return false;

      if (selectedGov !== 'all' && p.sellerGovernorate !== selectedGov) return false;

      if (selectedDiscountFilter === 'high_discount' && (!p.discount || p.discount < 30)) return false;
      if (selectedDiscountFilter === 'stagnant' && p.category !== 'stagnant') return false;

      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const mName = (p.name || '').toLowerCase().includes(q);
        const mPharm = (p.sellerPharmacyName || '').toLowerCase().includes(q);
        const mGov = (p.sellerGovernorate || '').toLowerCase().includes(q);
        return mName || mPharm || mGov;
      }
      return true;
    }).sort((a, b) => (b.discount || 0) - (a.discount || 0));
  }, [products, search, selectedGov, selectedDiscountFilter]);

  const handleOpenPurchaseModal = (product: Product) => {
    setSelectedProduct(product);
    setPurchaseQty(Math.min(product.quantity, 5));
  };

  const handleConfirmCashRepOrder = () => {
    if (!selectedProduct) return;
    if (purchaseQty <= 0 || purchaseQty > selectedProduct.quantity) {
      showToast('يرجى تحديد كمية صحيحة متاحة', 'error');
      return;
    }
    if (!repName.trim() || !repPhone.trim()) {
      showToast('يرجى كتابة اسم المندوب ورقم هاتفه', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = store.createWarehouseOrderFromPharmacy({
        warehouseId: warehouse.id,
        product: selectedProduct,
        quantity: purchaseQty,
        repName,
        repPhone,
        deliveryNotes
      });

      if (res.success && res.order) {
        showToast(`تم إصدار أمر الشراء بنجاح! مندوبك (${repName}) سيتوجه لصيدلية ${selectedProduct.sellerPharmacyName} للاستلام والدفع نقداً.`);
        if (onOrderCreated) onOrderCreated(res.order);
        setSelectedProduct(null);
      } else {
        showToast(res.error || 'فشل إتمام العملية', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'حدث خطأ أثناء إتمام الطلب', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6 pb-28 md:pb-16 max-w-5xl mx-auto px-1 sm:px-2" dir="rtl">
      
      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 max-w-md w-[90%] animate-in fade-in slide-in-from-top-4 duration-200">
          <div className={`p-3.5 rounded-2xl shadow-xl border flex items-center gap-2.5 text-xs font-bold ${
            toast.type === 'success'
              ? 'bg-slate-900 text-white border-slate-800'
              : 'bg-rose-600 text-white border-rose-700'
          }`}>
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-white shrink-0" />
            )}
            <span className="flex-1">{toast.message}</span>
          </div>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white rounded-3xl p-4 sm:p-6 shadow-md relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold mb-2">
              <Coins className="w-3.5 h-3.5 text-emerald-400" />
              <span>شراء رواكد الصيدليات نقدياً (كاش)</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black">
              اشترى مشتريات ورواكد من الصيدليات
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/80 mt-1 max-w-xl">
              تصفح الأدوية المعروضة من الصيدليات بخصومات تصل إلى 70%، واشترِ الكميات اللي محتاجها وابعت مندوب المخزن يستلم ويحاسب نقدي كاش في الصيدلية.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {onGoToHome && (
              <button
                type="button"
                onClick={onGoToHome}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
              >
                <span>الرئيسية</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="card-3d p-3.5 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="ابحث باسم الدواء، اسم الصيدلية، أو المحافظة..."
            className="w-full bg-slate-50/90 border border-slate-200 rounded-xl pr-9.5 pl-3 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 transition-all"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          {/* Governorate */}
          <select
            value={selectedGov}
            onChange={e => setSelectedGov(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer focus:bg-white focus:outline-none focus:border-emerald-600"
          >
            <option value="all">كل المحافظات</option>
            {governorates.map(gov => (
              <option key={gov} value={gov}>
                {gov}
              </option>
            ))}
          </select>

          {/* Discount filter */}
          <select
            value={selectedDiscountFilter}
            onChange={e => setSelectedDiscountFilter(e.target.value as any)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer focus:bg-white focus:outline-none focus:border-emerald-600"
          >
            <option value="all">كل العروض</option>
            <option value="high_discount">أعلى خصم (30% فما فوق 🔥)</option>
            <option value="stagnant">رواكد وبواقي صيدليات</option>
          </select>
        </div>
      </div>

      {/* Product List Count */}
      <div className="flex items-center justify-between px-1 text-xs">
        <span className="font-bold text-slate-700">
          الأصناف المتاحة من الصيدليات: <span className="font-mono font-black text-emerald-700">({filteredProducts.length})</span>
        </span>
        <span className="text-[11px] text-slate-500 font-medium">
          الدفع نقداً بواسطة المندوب عند الاستلام
        </span>
      </div>

      {/* Grid of Pharmacy Products */}
      {filteredProducts.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 text-center border border-slate-200 text-slate-500 space-y-2">
          <Store className="w-10 h-10 mx-auto text-slate-300" />
          <h3 className="text-sm font-bold text-slate-800">لا توجد أصناف مطابقة للبحث حالياً</h3>
          <p className="text-xs text-slate-400">جرب تغيير شروط البحث أو اختيار محافظة أخرى</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredProducts.map(product => {
            const hasDiscount = product.discount && product.discount > 0;
            return (
              <div
                key={product.productId}
                className="bg-white rounded-3xl p-4 border border-slate-200 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
              >
                <div>
                  {/* Top Bar: Pharmacy name & Discount badge */}
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1 truncate max-w-[170px]">
                      <Store className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                      <span className="truncate">{product.sellerPharmacyName}</span>
                    </span>

                    {hasDiscount && (
                      <span className="text-[11px] font-black px-2 py-0.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-mono shrink-0">
                        خصم {product.discount}%
                      </span>
                    )}
                  </div>

                  {/* Product Name */}
                  <h3 className="text-sm font-black text-slate-900 leading-snug mb-1">
                    {product.name}
                  </h3>

                  {/* Governorate & Area */}
                  <div className="flex items-center gap-1 text-[11px] text-slate-500 font-medium mb-3">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{product.sellerGovernorate || 'القاهرة'}</span>
                    {product.sellerArea && <span>• {product.sellerArea}</span>}
                  </div>

                  {/* Price Box */}
                  <div className="bg-slate-50 rounded-2xl p-2.5 border border-slate-100 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] text-slate-400 font-bold">سعر الشراء من الصيدلية</div>
                      <div className="text-base font-black text-emerald-700 font-mono">
                        {product.sellingPrice} ج.م
                      </div>
                    </div>
                    {product.originalPrice && product.originalPrice > product.sellingPrice && (
                      <div className="text-left">
                        <div className="text-[10px] text-slate-400 font-bold">السعر الرسمي</div>
                        <div className="text-xs text-slate-400 line-through font-mono">
                          {product.originalPrice} ج.م
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="text-[11px] text-slate-500 font-bold mt-2">
                    الكمية المتاحة بالصيدلية: <span className="font-mono text-purple-700">{product.quantity} علبة</span>
                  </div>
                </div>

                {/* Action Button: الشراء وإرسال مندوب */}
                <div className="mt-4 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => handleOpenPurchaseModal(product)}
                    className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer shadow-xs transition-all"
                  >
                    <Truck className="w-4 h-4 text-emerald-200" />
                    <span>شراء وإرسال مندوب كاش 🛵</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Rep Purchase Confirmation Modal */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-lg w-full p-4 sm:p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-150 space-y-4">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">
                    أمر شراء وإرسال مندوب نقدياً
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    استلام الدواء من الصيدلية والمحاسبة نقداً كاش
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Selected Product Summary */}
            <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200/80 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-black text-slate-900 text-sm">{selectedProduct.name}</span>
                <span className="font-mono font-bold text-emerald-700">{selectedProduct.sellingPrice} ج.م / علبة</span>
              </div>
              <div className="text-slate-600 flex items-center gap-1">
                <Store className="w-3.5 h-3.5 text-purple-600" />
                <span>صيدلية البائع: <strong>{selectedProduct.sellerPharmacyName}</strong></span>
                <span className="text-slate-400">({selectedProduct.sellerGovernorate || 'القاهرة'})</span>
              </div>
            </div>

            {/* Quantity Selector */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">
                الكمية المراد شراؤها (المتاح: {selectedProduct.quantity} علبة):
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min={1}
                  max={selectedProduct.quantity}
                  value={purchaseQty}
                  onChange={e => setPurchaseQty(Math.max(1, Math.min(selectedProduct.quantity, Number(e.target.value) || 1)))}
                  className="w-28 bg-white border border-slate-300 rounded-xl px-3 py-2 text-center text-sm font-mono font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                />
                <div className="text-xs font-bold text-slate-500">
                  الإجمالي المطلوب تسليمه للصيدلية كاش: <span className="text-emerald-700 font-mono font-black text-sm">{(selectedProduct.sellingPrice * purchaseQty).toFixed(2)} ج.م</span>
                </div>
              </div>
            </div>

            {/* Rep details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600">اسم المندوب المستلم:</label>
                <input
                  type="text"
                  value={repName}
                  onChange={e => setRepName(e.target.value)}
                  placeholder="اسم المندوب"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-600">رقم هاتف المندوب للتنسيق:</label>
                <input
                  type="text"
                  value={repPhone}
                  onChange={e => setRepPhone(e.target.value)}
                  placeholder="رقم الهاتف"
                  className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            {/* Delivery Notes */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-600">ملاحظات وموعد زيارة المندوب للصيدلية:</label>
              <input
                type="text"
                value={deliveryNotes}
                onChange={e => setDeliveryNotes(e.target.value)}
                placeholder="مثال: غداً الساعة 1 ظهراً للاستلام والمحاسبة نقداً"
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
              />
            </div>

            {/* Cash Guarantee Notice */}
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium flex items-start gap-2">
              <Coins className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                سيتم إخطار الصيدلية فوراً بحجز الصنف وتجهيزه، وسيتوجه مندوبك للاستلام والمحاسبة نقداً وتسليم المبلغ يداً بيد.
              </span>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmCashRepOrder}
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition-all flex items-center gap-2 cursor-pointer shadow-md disabled:opacity-50"
              >
                <Coins className="w-4 h-4" />
                <span>{isSubmitting ? 'جاري التأكيد...' : 'تأكيد وإرسال المندوب نقداً'}</span>
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
