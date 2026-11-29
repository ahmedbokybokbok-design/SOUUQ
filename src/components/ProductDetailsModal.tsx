import React, { useState } from 'react';
import { 
  X, 
  Minus, 
  Plus, 
  ShoppingCart, 
  CheckCircle2,
  LogIn,
  Pill,
  Building2,
  Store,
  Star,
  TrendingDown,
  ChevronRight,
  ShieldCheck,
  Check
} from 'lucide-react';
import { Product, Pharmacy, WarehouseProduct } from '../types';

interface ProductDetailsModalProps {
  product: Product | null;
  sellerPharmacy?: Pharmacy;
  currentPharmacy?: Pharmacy;
  currentPharmacyId?: string;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => boolean;
  onAddToCartFromWarehouse?: (whProduct: WarehouseProduct, quantity: number) => { success: boolean; error?: string };
}

export const ProductDetailsModal: React.FC<ProductDetailsModalProps> = ({
  product,
  sellerPharmacy,
  currentPharmacy,
  currentPharmacyId,
  onClose,
  onAddToCart,
  onAddToCartFromWarehouse,
}) => {
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  if (!product) return null;

  const activePharmacyId = currentPharmacy?.pharmacyId || currentPharmacyId;
  const isOwnOffer = activePharmacyId === product.sellerPharmacyId;
  const isOutOfStock = product.quantity <= 0 || product.status !== 'available';

  const safeSell = Number(product.sellingPrice) || 0;
  const safeOrig = Number(product.originalPrice) || 0;
  const discountPercent = product.discount > 0 
    ? product.discount 
    : (safeOrig > safeSell && safeOrig > 0 ? Math.round(((safeOrig - safeSell) / safeOrig) * 100) : 0);

  const publicPrice = safeOrig > safeSell && safeOrig > 0 
    ? safeOrig 
    : (safeSell > 0 && discountPercent > 0 ? Number((safeSell / (1 - discountPercent / 100)).toFixed(2)) : safeSell);

  const savingsAmount = publicPrice > safeSell ? Number((publicPrice - safeSell).toFixed(2)) : 0;

  const handleDecrease = () => {
    setQuantity(prev => Math.max(1, prev - 1));
  };

  const handleIncrease = () => {
    setQuantity(prev => Math.min(product.quantity || 99, prev + 1));
  };

  const handleAddToCart = () => {
    if (isOwnOffer || isOutOfStock) return;
    const ok = onAddToCart(product, quantity);
    if (ok) {
      setJustAdded(true);
      setTimeout(() => {
        setJustAdded(false);
        onClose();
      }, 900);
    }
  };

  const subtotal = Number((safeSell * quantity).toFixed(2));

  return (
    <div 
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
      dir="rtl"
    >
      <div className="fixed inset-0" onClick={onClose} />

      <div 
        className="relative z-10 bg-white rounded-t-3xl sm:rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Top Header: Back button + Title */}
        <div className="p-4 border-b border-slate-100 bg-white flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 text-slate-700 transition-colors cursor-pointer flex items-center gap-1"
            aria-label="الرجوع"
          >
            <ChevronRight className="w-5 h-5 stroke-[2.5]" />
            <span className="text-xs font-bold">رجوع</span>
          </button>

          <h2 className="text-sm font-black text-slate-900 truncate max-w-[200px] text-center">
            تفاصيل المنتج
          </h2>

          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4 stroke-[2]" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          
          {/* Product Image & Discount Badge */}
          <div className="relative w-full h-44 sm:h-48 rounded-2xl bg-slate-50 border border-slate-100 p-4 flex items-center justify-center overflow-hidden">
            <img
              src={product.imageUrl}
              alt={product.name}
              className="w-full h-full object-contain"
              onError={e => {
                (e.currentTarget as HTMLImageElement).src = 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=300&auto=format&fit=crop&q=70';
              }}
            />

            {discountPercent > 0 && (
              <div className="absolute top-3 right-3 inline-flex items-center gap-1 font-black text-xs px-2.5 py-1 rounded-xl bg-emerald-600 text-white shadow-xs">
                <TrendingDown className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>خصم {discountPercent}%</span>
              </div>
            )}
          </div>

          {/* Product Name & Company */}
          <div>
            <h1 className="text-lg font-black text-slate-900 leading-snug">
              {product.name}
            </h1>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5 text-slate-400" />
              <span>{product.notes || product.sellerPharmacyName || 'شركة أدوية معتمدة'}</span>
            </p>
          </div>

          {/* Pricing Box */}
          <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-100 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>سعر الجمهور:</span>
              <span className="line-through font-mono text-slate-400">{publicPrice.toFixed(2)} ج.م</span>
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-slate-200/60">
              <span className="text-sm font-bold text-slate-700">سعر الشراء:</span>
              <div className="flex items-baseline gap-1">
                <span className="text-xl font-black text-slate-900 font-mono">
                  {safeSell.toFixed(2)}
                </span>
                <span className="text-xs font-bold text-slate-600">ج.م</span>
              </div>
            </div>

            {savingsAmount > 0 && (
              <div className="flex items-center justify-between text-xs font-black text-emerald-600 pt-1">
                <span>التوفير لصيدليتك:</span>
                <span>وفر {savingsAmount.toFixed(2)} ج.م</span>
              </div>
            )}
          </div>

          {/* Available stock */}
          <div className="text-xs text-slate-600 flex items-center justify-between px-1">
            <span>الكمية المتاحة بالمخزن:</span>
            <strong className="text-slate-900 font-mono">متوفر {product.quantity} وحدة</strong>
          </div>

          {/* Seller Pharmacy Information Card */}
          <div className="p-3.5 rounded-2xl bg-purple-50/60 border border-purple-100 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-purple-700">بيانات الصيدلية العارضة:</span>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-purple-100 text-purple-800 px-2 py-0.5 rounded-md">
                <ShieldCheck className="w-3 h-3 text-purple-700" />
                <span>صيدلية معتمدة</span>
              </span>
            </div>

            <div className="flex items-start gap-2.5 pt-1">
              <div className="w-9 h-9 rounded-xl bg-purple-600 text-white flex items-center justify-center shrink-0">
                <Store className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-black text-xs sm:text-sm text-slate-900 truncate">
                  {sellerPharmacy?.name || product.sellerPharmacyName || 'صيدلية زميلة'}
                </p>
                {sellerPharmacy?.ownerName && (
                  <p className="text-[11px] text-slate-500 truncate">
                    إشراف: د. {sellerPharmacy.ownerName}
                  </p>
                )}
                <p className="text-[11px] text-slate-500 truncate">
                  {[product.sellerGovernorate || sellerPharmacy?.governorate, product.sellerArea || sellerPharmacy?.area].filter(Boolean).join(' • ') || 'جمهورية مصر العربية'}
                </p>
              </div>
            </div>

            {product.notes && (
              <div className="pt-2 border-t border-purple-200/60 text-xs text-purple-900">
                <span className="font-bold">ملاحظات العرض: </span>
                <span>{product.notes}</span>
              </div>
            )}
          </div>

        </div>

        {/* Bottom Bar: Quantity selector & Primary Action */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center gap-3 shrink-0">
          {/* Quantity Selector */}
          <div className="flex items-center border border-slate-200 rounded-xl bg-white p-1">
            <button
              type="button"
              onClick={handleDecrease}
              disabled={quantity <= 1}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
              aria-label="تقليل الكمية"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="w-8 text-center font-black text-sm text-slate-900 font-mono">
              {quantity}
            </span>
            <button
              type="button"
              onClick={handleIncrease}
              disabled={quantity >= product.quantity}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
              aria-label="زيادة الكمية"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Add to Cart button */}
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={isOutOfStock || isOwnOffer}
            className={`flex-1 h-11 px-4 rounded-xl text-sm font-black flex items-center justify-center gap-2 transition-all cursor-pointer shadow-xs ${
              justAdded
                ? 'bg-emerald-600 text-white'
                : isOwnOffer || isOutOfStock
                ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                : 'bg-purple-600 hover:bg-purple-700 active:scale-98 text-white'
            }`}
          >
            {justAdded ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>تمت الإضافة للسلة</span>
              </>
            ) : !currentPharmacy ? (
              <>
                <LogIn className="w-4 h-4" />
                <span>دخول للشراء ({subtotal.toFixed(2)} ج.م)</span>
              </>
            ) : (
              <>
                <ShoppingCart className="w-4 h-4" />
                <span>أضف للسلة ({subtotal.toFixed(2)} ج.م)</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
