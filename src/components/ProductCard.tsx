import React, { useState } from 'react';
import { 
  ShoppingCart, 
  Store, 
  Minus, 
  Plus, 
  Check, 
  TrendingDown, 
  MapPin,
  Calendar,
  Sparkles
} from 'lucide-react';
import { Product, Pharmacy } from '../types';

interface ProductCardProps {
  product: Product;
  currentPharmacy?: Pharmacy;
  currentPharmacyId?: string;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, quantity: number) => boolean;
  onOpenComparison?: (product: Product) => void;
  distributorCount?: number;
  dense?: boolean;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  currentPharmacy,
  currentPharmacyId,
  onSelectProduct,
  onAddToCart,
}) => {
  const [selectedQty, setSelectedQty] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  const activePharmacyId = currentPharmacy?.pharmacyId || currentPharmacyId;
  const isOwnOffer = activePharmacyId === product.sellerPharmacyId;
  const isOutOfStock = product.quantity <= 0 || product.status !== 'available';

  // Calculate pricing & savings
  const safeSell = Number(product.sellingPrice) || 0;
  const safeOrig = Number(product.originalPrice) || 0;
  const discountPercent = product.discount > 0 
    ? product.discount 
    : (safeOrig > safeSell && safeOrig > 0 ? Math.round(((safeOrig - safeSell) / safeOrig) * 100) : 0);

  const publicPrice = safeOrig > safeSell && safeOrig > 0
    ? safeOrig
    : (safeSell > 0 && discountPercent > 0 ? Number((safeSell / (1 - discountPercent / 100)).toFixed(2)) : safeSell);

  const savingsAmount = publicPrice > safeSell ? Number((publicPrice - safeSell).toFixed(2)) : 0;

  const handleDecrease = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedQty(prev => Math.max(1, prev - 1));
  };

  const handleIncrease = (e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedQty(prev => Math.min(Math.max(1, product.quantity), prev + 1));
  };

  const handleAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOwnOffer || isOutOfStock) return;

    const ok = onAddToCart(product, selectedQty);
    if (ok) {
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1400);
      setSelectedQty(1);
    }
  };

  const pharmacyName = product.sellerPharmacyName || 'صيدلية زميلة';
  const locationText = [product.sellerGovernorate, product.sellerArea].filter(Boolean).join(' • ') || 'صيدلية مسجلة';

  return (
    <div 
      onClick={() => onSelectProduct(product)}
      className="card-3d group rounded-2xl p-3.5 sm:p-4 hover:border-purple-400 transition-all duration-200 flex flex-col justify-between cursor-pointer relative overflow-hidden"
      dir="rtl"
    >
      {/* Top Section: Image & Header Details */}
      <div className="flex items-start gap-3">
        {/* Product Image Container */}
        <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-b from-slate-50 to-slate-100/90 border border-slate-200/80 p-1.5 shrink-0 flex items-center justify-center overflow-hidden shadow-[inset_0_1px_3px_rgba(0,0,0,0.04)]">
          <img
            src={product.imageUrl}
            alt={product.name}
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
            loading="lazy"
            onError={e => {
              (e.currentTarget as HTMLImageElement).src = 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=200&auto=format&fit=crop&q=70';
            }}
          />

          {isOutOfStock && (
            <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-2xs flex items-center justify-center">
              <span className="text-[10px] text-white font-bold bg-rose-600/90 px-2 py-0.5 rounded-md">تم النفاذ</span>
            </div>
          )}
        </div>

        {/* Content Details */}
        <div className="flex-1 min-w-0 flex flex-col justify-between">
          
          {/* Discount Badge & Seller Tag */}
          <div className="flex items-center justify-between gap-1.5 mb-1">
            {discountPercent > 0 ? (
              <span className="inline-flex items-center gap-1 font-black text-xs px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-[0_2px_6px_rgba(16,185,129,0.3)] border-t border-white/30">
                <TrendingDown className="w-3 h-3 stroke-[2.5]" />
                <span>خصم {discountPercent}%</span>
              </span>
            ) : (
              <span className="text-[11px] font-black text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-100">
                عرض راكد
              </span>
            )}

            {isOwnOffer ? (
              <span className="text-[10px] font-black bg-purple-100 text-purple-900 border border-purple-200 px-2 py-0.5 rounded-md">
                عرض صيدليتك
              </span>
            ) : (
              <span className="text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-md">
                تبادل صيدليات
              </span>
            )}
          </div>

          {/* Product Name */}
          <h3 className="font-black text-slate-900 text-sm sm:text-base leading-snug line-clamp-2 group-hover:text-purple-700 transition-colors">
            {product.name}
          </h3>

          {/* Seller Pharmacy Name */}
          <div className="flex items-center gap-1 text-xs text-slate-600 mt-1">
            <Store className="w-3.5 h-3.5 text-purple-600 shrink-0" />
            <span className="truncate font-bold">{pharmacyName}</span>
          </div>

          {/* Location & Available Stock */}
          <div className="flex items-center justify-between gap-1 text-[11px] text-slate-400 mt-0.5">
            <span className="truncate flex items-center gap-0.5">
              <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
              <span>{locationText}</span>
            </span>
            <span className="shrink-0">
              متاح: <strong className="text-slate-700 font-mono">{product.quantity}</strong> علبة
            </span>
          </div>
        </div>
      </div>

      {/* Product Notes / Condition if available */}
      {product.notes && (
        <div className="mt-2.5 px-2.5 py-1.5 rounded-xl bg-purple-50/50 border border-purple-100 text-[11px] text-purple-900 font-medium truncate">
          <span className="font-bold text-purple-700">ملاحظات الصيدلية: </span>
          {product.notes}
        </div>
      )}

      {/* Pricing & Savings Breakdown */}
      <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-end justify-between gap-2">
        <div>
          {/* Public price */}
          {publicPrice > safeSell && (
            <div className="text-[11px] text-slate-400 leading-tight">
              سعر الجمهور: <span className="line-through font-mono">{publicPrice.toFixed(2)} ج.م</span>
            </div>
          )}

          {/* Purchase price (Pharmacy Selling price) */}
          <div className="flex items-baseline gap-1 mt-0.5">
            <span className="text-xs font-bold text-slate-600">سعر الصيدلية:</span>
            <span className="text-base sm:text-lg font-black text-slate-900 font-mono tracking-tight">
              {safeSell.toFixed(2)}
            </span>
            <span className="text-xs font-bold text-slate-500">ج.م</span>
          </div>

          {/* Savings amount */}
          {savingsAmount > 0 && (
            <div className="text-[11px] font-black text-emerald-600 mt-0.5">
              وفر لصيدليتك {savingsAmount.toFixed(2)} ج.م
            </div>
          )}
        </div>

        {/* Quantity Stepper & Add Button */}
        <div className="flex items-center gap-1.5 shrink-0" onClick={e => e.stopPropagation()}>
          {!isOwnOffer && !isOutOfStock ? (
            <>
              {/* 3D Stepper */}
              <div className="flex items-center border border-slate-200/90 rounded-xl bg-gradient-to-b from-slate-50 to-slate-100/90 p-0.5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)]">
                <button
                  type="button"
                  onClick={handleDecrease}
                  className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-700 bg-white shadow-2xs hover:bg-slate-50 active:scale-90 transition-all cursor-pointer"
                  aria-label="تقليل الكمية"
                >
                  <Minus className="w-3 h-3 stroke-[2.5]" />
                </button>
                <span className="w-6 text-center font-black text-xs text-slate-800 font-mono">
                  {selectedQty}
                </span>
                <button
                  type="button"
                  onClick={handleIncrease}
                  disabled={selectedQty >= product.quantity}
                  className="w-6 h-6 rounded-lg flex items-center justify-center text-slate-700 bg-white shadow-2xs hover:bg-slate-50 active:scale-90 disabled:opacity-30 transition-all cursor-pointer"
                  aria-label="زيادة الكمية"
                >
                  <Plus className="w-3 h-3 stroke-[2.5]" />
                </button>
              </div>

              {/* 3D Add Button */}
              <button
                type="button"
                onClick={handleAdd}
                className={`h-8 px-3 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  justAdded
                    ? 'btn-3d-emerald text-white'
                    : 'btn-3d-purple text-white'
                }`}
                title="أضف للسلة"
              >
                {justAdded ? (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                    <span>تمت الإضافة</span>
                  </>
                ) : (
                  <>
                    <ShoppingCart className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>شراء</span>
                  </>
                )}
              </button>
            </>
          ) : (
            <span className="text-xs text-slate-400 bg-slate-100 px-3 py-1.5 rounded-xl font-bold">
              {isOwnOffer ? 'عرض صيدليتك' : 'تم النفاذ'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
