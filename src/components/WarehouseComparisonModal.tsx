import React, { useState } from 'react';
import { 
  X, 
  Building2, 
  ShoppingCart, 
  Check, 
  AlertCircle,
  Package,
  Minus,
  Plus,
  Star,
  Award,
  TrendingDown,
  Layers
} from 'lucide-react';
import { GroupedMedicineOffer, WarehouseProduct, Pharmacy } from '../types';

interface WarehouseComparisonModalProps {
  medicine: GroupedMedicineOffer | null;
  currentPharmacy?: Pharmacy;
  initialQuantity?: number;
  onClose: () => void;
  onAddToCartFromWarehouse: (whProduct: WarehouseProduct, quantity: number) => { success: boolean; error?: string };
}

export const WarehouseComparisonModal: React.FC<WarehouseComparisonModalProps> = ({
  medicine,
  currentPharmacy,
  initialQuantity = 1,
  onClose,
  onAddToCartFromWarehouse,
}) => {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [addedWarehouseId, setAddedWarehouseId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Mobile Back Button Support
  React.useEffect(() => {
    if (!medicine) return;
    const handlePop = () => {
      onClose();
    };
    window.history.pushState({ type: 'modal', name: 'warehouse-compare' }, '');
    window.addEventListener('popstate', handlePop);
    return () => {
      window.removeEventListener('popstate', handlePop);
    };
  }, [medicine, onClose]);

  const handleSafeClose = () => {
    if (window.history.state && window.history.state.name === 'warehouse-compare') {
      window.history.back();
    } else {
      onClose();
    }
  };

  if (!medicine) return null;

  const getQty = (productUniqueId: string) => quantities[productUniqueId] || initialQuantity || 1;

  const handleQtyChange = (productUniqueId: string, maxQty: number, delta: number) => {
    const current = getQty(productUniqueId);
    const next = Math.max(1, Math.min(maxQty, current + delta));
    setQuantities(prev => ({ ...prev, [productUniqueId]: next }));
  };

  const handleAdd = (whOffer: WarehouseProduct) => {
    setErrorMessage(null);
    const qty = getQty(whOffer.id);
    const result = onAddToCartFromWarehouse(whOffer, qty);
    if (result.success) {
      setAddedWarehouseId(whOffer.id);
      setTimeout(() => setAddedWarehouseId(null), 1400);
    } else {
      setErrorMessage(result.error || 'تعذر إضافة الصنف للسلة');
    }
  };

  const topOffers = Array.isArray(medicine.offers) ? medicine.offers.slice(0, 4) : [];

  // Determine the best (cheapest) offer
  const sortedOffers = [...topOffers].sort((a, b) => a.netPrice - b.netPrice);
  const bestOfferId = sortedOffers[0]?.id;

  return (
    <div 
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
      dir="rtl"
    >
      {/* Click backdrop */}
      <div className="fixed inset-0" onClick={handleSafeClose} />

      {/* Modal sheet */}
      <div 
        className="relative z-10 bg-white rounded-t-3xl sm:rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[85vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/70 flex items-start justify-between gap-3 shrink-0">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-0.5 rounded-lg bg-teal-50 text-teal-700 border border-teal-200">
                <Layers className="w-3 h-3" />
                <span>مقارنة عروض الموزعين ({topOffers.length})</span>
              </span>
              {medicine.productCode && (
                <span className="text-[10px] font-mono text-slate-400 bg-white border border-slate-200 px-1.5 py-0.5 rounded">
                  {medicine.productCode}
                </span>
              )}
            </div>

            <h2 className="text-base sm:text-lg font-black text-slate-900 leading-tight">
              {medicine.name}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {medicine.companyName} {medicine.unit ? `• ${medicine.unit}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={handleSafeClose}
            className="w-8 h-8 rounded-full bg-slate-200/80 hover:bg-slate-300 text-slate-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>

        {/* Error notification */}
        {errorMessage && (
          <div className="mx-4 mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2 shrink-0">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-bold">{errorMessage}</span>
          </div>
        )}

        {/* Offers comparison list */}
        <div className="p-4 sm:p-5 space-y-3 overflow-y-auto flex-1 divide-y-0">
          {topOffers.map(whOffer => {
            const isBest = whOffer.id === bestOfferId;
            const isJustAdded = addedWarehouseId === whOffer.id;
            const currentQty = getQty(whOffer.id);
            const pubPrice = Number(whOffer.sellingPrice) || 0;
            const netPrice = Number(whOffer.netPrice) || 0;
            const savings = pubPrice > netPrice ? Number((pubPrice - netPrice).toFixed(2)) : 0;

            return (
              <div 
                key={whOffer.id}
                className={`p-3.5 sm:p-4 rounded-2xl border transition-all ${
                  isBest 
                    ? 'border-teal-400 bg-teal-50/30 shadow-[0_4px_16px_rgba(20,184,166,0.15)] ring-1 ring-teal-400/40' 
                    : 'card-3d'
                }`}
              >
                {/* Top line: Distributor name, Star Rating & Best Badge */}
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${isBest ? 'bg-gradient-to-br from-teal-400 to-emerald-600 text-white' : 'bg-gradient-to-br from-purple-400 to-indigo-600 text-white'}`}>
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-black text-slate-900 text-xs sm:text-sm truncate">
                          {whOffer.warehouseName}
                        </span>
                        {isBest && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-black px-1.5 py-0.5 rounded-md bg-gradient-to-r from-teal-500 to-emerald-600 text-white shadow-[0_2px_6px_rgba(20,184,166,0.35)] border-t border-white/30">
                            <Award className="w-3 h-3 stroke-[2.5]" />
                            <span>أفضل سعر</span>
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-amber-500 mt-0.5">
                        <div className="flex items-center">
                          {[...Array(5)].map((_, i) => (
                            <Star key={i} className="w-2.5 h-2.5 fill-current" />
                          ))}
                        </div>
                        <span className="text-slate-400 font-sans">4.9</span>
                      </div>
                    </div>
                  </div>

                  {/* Discount badge */}
                  {whOffer.discount > 0 && (
                    <span className="font-black text-xs px-2.5 py-1 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-[0_2px_6px_rgba(16,185,129,0.3)] border-t border-white/30 shrink-0">
                      خصم {whOffer.discount}%
                    </span>
                  )}
                </div>

                {/* Price & Stock Line */}
                <div className="flex items-baseline justify-between py-2 border-t border-slate-100 text-xs">
                  <div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xs text-slate-500 font-bold">السعر:</span>
                      <span className="text-base sm:text-lg font-black text-slate-900 font-mono">
                        {netPrice.toFixed(2)}
                      </span>
                      <span className="text-xs font-bold text-slate-600">ج.م</span>
                      {pubPrice > netPrice && (
                        <span className="text-xs text-slate-400 line-through font-mono mr-1">
                          {pubPrice.toFixed(2)} ج.م
                        </span>
                      )}
                    </div>
                    {savings > 0 && (
                      <span className="text-[11px] text-emerald-600 font-bold block mt-0.5">
                        التوفير: {savings} ج.م
                      </span>
                    )}
                  </div>

                  <span className="text-xs text-slate-500">
                    متوفر: <strong className="text-slate-800 font-mono">{whOffer.quantity}</strong>
                  </span>
                </div>

                {/* Stepper and Add to Cart Button */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center border border-slate-200/90 rounded-xl bg-gradient-to-b from-slate-50 to-slate-100/90 p-0.5 text-xs shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)]">
                    <button
                      type="button"
                      onClick={() => handleQtyChange(whOffer.id, whOffer.quantity, -1)}
                      disabled={currentQty <= 1}
                      className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-700 bg-white shadow-2xs hover:bg-slate-50 active:scale-90 disabled:opacity-30 cursor-pointer"
                      aria-label="تقليل"
                    >
                      <Minus className="w-3 h-3 stroke-[2.5]" />
                    </button>
                    <span className="w-7 text-center font-black text-xs text-slate-800 font-mono">
                      {currentQty}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleQtyChange(whOffer.id, whOffer.quantity, 1)}
                      disabled={currentQty >= whOffer.quantity}
                      className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-700 bg-white shadow-2xs hover:bg-slate-50 active:scale-90 disabled:opacity-30 cursor-pointer"
                      aria-label="زيادة"
                    >
                      <Plus className="w-3 h-3 stroke-[2.5]" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAdd(whOffer)}
                    className={`flex-1 h-9 px-4 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      isJustAdded
                        ? 'btn-3d-emerald text-white'
                        : isBest
                        ? 'btn-3d-emerald text-white'
                        : 'btn-3d-purple text-white'
                    }`}
                  >
                    {isJustAdded ? (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>تمت الإضافة للسلة</span>
                      </>
                    ) : (
                      <>
                        <ShoppingCart className="w-4 h-4 stroke-[2.5]" />
                        <span>طلب من هذا المخزن</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Modal Footer */}
        <div className="p-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span>أسعار لحظية وفحص مخزون مباشر مع الموزعين</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 font-bold text-slate-700 transition-colors cursor-pointer text-xs"
          >
            إغلاق
          </button>
        </div>
      </div>
    </div>
  );
};
