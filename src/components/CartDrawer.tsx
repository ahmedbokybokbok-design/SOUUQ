import React, { useState } from 'react';
import { 
  ChevronRight, 
  Trash2, 
  Minus, 
  Plus, 
  ShoppingBag,
  Building2,
  AlertTriangle,
  CheckCircle2,
  Split,
  Truck,
  ArrowRight
} from 'lucide-react';
import { CartItem, Pharmacy, Warehouse } from '../types';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  currentPharmacy?: Pharmacy;
  warehouses?: Warehouse[];
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  onProceedToConfirm: () => void;
  onInspectProduct?: (productId: string) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  cartItems,
  currentPharmacy,
  warehouses = [],
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onProceedToConfirm,
}) => {
  const [selectedVendorId, setSelectedVendorId] = useState<string>('all');
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  if (!isOpen) return null;

  // Group items by vendor (distributor or pharmacy)
  const groupedByVendor: Record<string, { 
    id: string;
    name: string; 
    type: 'warehouse' | 'pharmacy';
    area: string;
    governorate: string;
    items: CartItem[]; 
    subtotal: number;
    minOrder: number;
  }> = {};

  for (const item of cartItems) {
    const isWarehouse = item.sourceType === 'warehouse';
    const vendorId = isWarehouse ? (item.warehouseId || item.sellerPharmacyId) : item.sellerPharmacyId;
    const vendorName = isWarehouse ? (item.warehouseName || item.sellerPharmacyName) : item.sellerPharmacyName;
    const itemArea = item.sellerArea || (isWarehouse ? 'المركز اللوجستي' : 'صيدلية شريكة');
    const itemGov = item.sellerGovernorate || 'القاهرة';
    const matchedWarehouse = isWarehouse ? warehouses.find(w => w.id === vendorId) : undefined;
    const vendorMinOrder = isWarehouse ? (matchedWarehouse?.minOrderValue || 0) : 0;

    if (!groupedByVendor[vendorId]) {
      groupedByVendor[vendorId] = {
        id: vendorId,
        name: vendorName,
        type: isWarehouse ? 'warehouse' : 'pharmacy',
        area: itemArea,
        governorate: itemGov,
        items: [],
        subtotal: 0,
        minOrder: vendorMinOrder,
      };
    }
    groupedByVendor[vendorId].items.push(item);
    groupedByVendor[vendorId].subtotal += item.price * item.quantity;
  }

  const vendorsList = Object.values(groupedByVendor);
  const vendorCount = vendorsList.length;
  const grandTotal = cartItems.reduce((acc, curr) => acc + curr.price * curr.quantity, 0);
  const totalItemsCount = cartItems.reduce((acc, curr) => acc + curr.quantity, 0);

  // Active vendor filter
  const activeVendor = selectedVendorId !== 'all' ? groupedByVendor[selectedVendorId] : null;
  const displayedItems = activeVendor ? activeVendor.items : cartItems;

  return (
    <div 
      className="fixed inset-0 z-50 overflow-hidden bg-slate-900/60 backdrop-blur-xs flex justify-end sm:justify-center items-stretch animate-in fade-in duration-200"
      dir="rtl"
    >
      {/* Click outside backdrop */}
      <div className="fixed inset-0" onClick={onClose} />

      {/* Cart Container */}
      <div 
        className="relative z-10 w-full sm:max-w-md bg-white h-full shadow-2xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-slate-100 bg-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 -mr-1.5 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
              aria-label="الرجوع"
            >
              <ChevronRight className="w-6 h-6 stroke-[2.2]" />
            </button>
            <h2 className="text-base font-black text-slate-900">
              السلة ({totalItemsCount})
            </h2>
          </div>

          {cartItems.length > 0 && (
            <button
              type="button"
              onClick={() => setShowClearConfirm(true)}
              className="text-xs font-bold text-slate-400 hover:text-rose-600 px-2 py-1 transition-colors cursor-pointer"
            >
              تفريغ السلة
            </button>
          )}
        </div>

        {/* Clear Confirm Notification */}
        {showClearConfirm && (
          <div className="p-3 bg-rose-50 border-b border-rose-200 flex items-center justify-between gap-2 shrink-0 animate-in slide-in-from-top-2">
            <span className="text-xs text-rose-900 font-bold">هل أنت متأكد من حذف جميع الأصناف؟</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearCart();
                  setShowClearConfirm(false);
                }}
                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-black rounded-lg cursor-pointer"
              >
                تأكيد
              </button>
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="px-2 py-1 text-xs text-slate-600 hover:bg-rose-100 rounded-lg cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        )}

        {/* Empty State */}
        {cartItems.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-400">
            <div className="w-20 h-20 rounded-full bg-purple-50 flex items-center justify-center mb-4">
              <ShoppingBag className="w-10 h-10 text-purple-600 stroke-[1.5]" />
            </div>
            <p className="text-base font-black text-slate-900 mb-1">سلتك فارغة حالياً</p>
            <p className="text-xs text-slate-500 mb-5 max-w-xs leading-relaxed">
              تصفح أصناف الأدوية وقارن أسعار الموزعين لإضافة طلبات الشراء.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-black transition-colors cursor-pointer shadow-xs"
            >
              تصفح الأدوية الآن
            </button>
          </div>
        ) : (
          <>
            {/* Distributor Selectors (قسم السلة حسب الموزع) */}
            {vendorCount > 1 && (
              <div className="p-3 bg-slate-50 border-b border-slate-100 shrink-0">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-2">
                  <Split className="w-3.5 h-3.5 text-purple-600" />
                  <span>الموزعون في السلة ({vendorCount}):</span>
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setSelectedVendorId('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                      selectedVendorId === 'all'
                        ? 'bg-purple-600 text-white shadow-xs'
                        : 'bg-white text-slate-700 border border-slate-200 hover:border-purple-300'
                    }`}
                  >
                    كل الموزعين ({totalItemsCount})
                  </button>

                  {vendorsList.map(vendor => (
                    <button
                      key={vendor.id}
                      type="button"
                      onClick={() => setSelectedVendorId(vendor.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1.5 ${
                        selectedVendorId === vendor.id
                          ? 'bg-purple-600 text-white shadow-xs'
                          : 'bg-white text-slate-700 border border-slate-200 hover:border-purple-300'
                      }`}
                    >
                      <Building2 className="w-3 h-3" />
                      <span>{vendor.name}</span>
                      <span className="text-[10px] opacity-80">({vendor.items.length})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Minimum Order Warning & Progress Bar */}
            {activeVendor && activeVendor.minOrder > 0 && (
              <div className="p-3.5 bg-purple-50/50 border-b border-purple-100/60 shrink-0">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <div className="flex items-center gap-1 font-bold text-slate-900">
                    <Building2 className="w-3.5 h-3.5 text-purple-600" />
                    <span>{activeVendor.name}</span>
                    <span className="text-slate-400 font-normal">({activeVendor.items.length} أصناف)</span>
                  </div>
                  <span className="font-mono font-black text-purple-700">
                    {activeVendor.subtotal.toFixed(2)} ج.م
                  </span>
                </div>

                {activeVendor.subtotal < activeVendor.minOrder ? (
                  <div>
                    <div className="flex items-center gap-1 text-[11px] font-bold text-amber-700 mb-1">
                      <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0" />
                      <span>الحد الأدنى للطلب {activeVendor.minOrder.toLocaleString()} ج.م</span>
                      <span>• أضف {(activeVendor.minOrder - activeVendor.subtotal).toFixed(2)} ج.م لإتمام الطلب</span>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                      <div 
                        className="bg-purple-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${Math.min(100, (activeVendor.subtotal / activeVendor.minOrder) * 100)}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1">
                      متبقي {(activeVendor.minOrder - activeVendor.subtotal).toFixed(2)} ج.م للوصول للحد الأدنى
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span>تم استيفاء الحد الأدنى للطلب ({activeVendor.minOrder.toLocaleString()} ج.م)</span>
                  </div>
                )}
              </div>
            )}

            {/* Cart Product Items List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {displayedItems.map(item => {
                const itemTotal = item.price * item.quantity;
                const unitPrice = item.price;
                const discountPercent = item.discount || 0;

                return (
                  <div 
                    key={item.productId}
                    className="p-3 rounded-2xl bg-white border border-slate-100 shadow-[0_2px_8px_rgba(0,0,0,0.02)] flex items-start gap-3 relative group"
                  >
                    {/* Product Thumbnail */}
                    <div className="w-16 h-16 rounded-xl bg-slate-50 border border-slate-100 p-1 shrink-0 flex items-center justify-center overflow-hidden">
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-full h-full object-contain"
                        onError={e => {
                          (e.currentTarget as HTMLImageElement).src = 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=120&auto=format&fit=crop&q=70';
                        }}
                      />
                    </div>

                    {/* Product Details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-1">
                        <div className="min-w-0">
                          {discountPercent > 0 && (
                            <span className="text-[10px] font-black px-1.5 py-0.2 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 inline-block mb-0.5">
                              خصم {discountPercent}%
                            </span>
                          )}
                          <h3 className="font-bold text-slate-900 text-xs sm:text-sm leading-tight truncate">
                            {item.name}
                          </h3>
                          <p className="text-[10px] text-slate-400 mt-0.5 truncate">
                            {item.warehouseName || item.sellerPharmacyName}
                          </p>
                        </div>

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.productId)}
                          className="p-1 text-slate-300 hover:text-rose-600 transition-colors cursor-pointer"
                          title="حذف من السلة"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Pricing & Stepper Line */}
                      <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-slate-100">
                        <div>
                          <div className="text-[10px] text-slate-400">
                            سعر الوحدة: <span className="font-mono">{unitPrice.toFixed(2)} ج.م</span>
                          </div>
                          <div className="text-xs font-black text-slate-900 font-mono mt-0.5">
                            الإجمالي: {itemTotal.toFixed(2)} ج.م
                          </div>
                        </div>

                        {/* Stepper */}
                        <div className="flex items-center border border-slate-200 rounded-xl bg-slate-50 p-0.5 text-xs">
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.productId, item.quantity - 1)}
                            className="w-5 h-5 flex items-center justify-center text-slate-600 hover:bg-white rounded-lg transition-colors cursor-pointer font-bold"
                            title="تقليل"
                          >
                            <Minus className="w-2.5 h-2.5" />
                          </button>
                          
                          <span className="min-w-5 text-center font-black text-slate-900 text-xs font-mono">
                            {item.quantity}
                          </span>

                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.productId, item.quantity + 1)}
                            disabled={item.quantity >= item.maxAvailable}
                            className="w-5 h-5 flex items-center justify-center text-slate-600 hover:bg-white disabled:opacity-30 rounded-lg transition-colors cursor-pointer font-bold"
                            title="زيادة"
                          >
                            <Plus className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom Checkout Section */}
            <div className="p-4 bg-slate-50 border-t border-slate-200/80 space-y-3 shrink-0">
              {vendorCount > 1 && (
                <div className="text-[11px] text-slate-500 bg-white p-2 rounded-xl border border-slate-200 flex items-center gap-1.5">
                  <Split className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                  <span>سيتم إنشاء طلب منفصل لكل موزع تلقائياً ({vendorCount} موزعين)</span>
                </div>
              )}

              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>إجمالي الأصناف:</span>
                <span className="font-bold text-slate-800">{totalItemsCount} قطعة</span>
              </div>

              <div className="flex items-center justify-between text-base font-black text-slate-900 border-t border-slate-200/60 pt-2">
                <span>إجمالي الطلبات:</span>
                <span className="text-xl text-purple-700 font-mono">
                  {grandTotal.toFixed(2)} ج.م
                </span>
              </div>

              <button
                type="button"
                onClick={onProceedToConfirm}
                className="w-full h-12 rounded-xl bg-purple-600 hover:bg-purple-700 active:scale-98 text-white font-black text-sm flex items-center justify-center gap-2 transition-all shadow-md cursor-pointer"
              >
                <span>متابعة إتمام الطلب</span>
                <ChevronRight className="w-5 h-5 rotate-180" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
