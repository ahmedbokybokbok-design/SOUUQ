import React, { useState } from 'react';
import { 
  PackageCheck, 
  PlusCircle, 
  Edit3, 
  PauseCircle, 
  PlayCircle, 
  Trash2, 
  AlertCircle,
  CheckCircle2,
  Package,
  TrendingDown,
  X,
  ChevronRight,
  Truck,
  Store,
  Users
} from 'lucide-react';
import { Product, Pharmacy } from '../types';

interface MyOffersViewProps {
  products: Product[];
  currentPharmacy?: Pharmacy;
  onOpenAddOffer: () => void;
  onToggleStatus: (productId: string) => void;
  onDeleteOffer: (productId: string) => void | Promise<void>;
  onUpdateOffer: (productId: string, updates: Partial<Product>) => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  onGoBack?: () => void;
  onGoToSalesOrders?: () => void;
}

export const MyOffersView: React.FC<MyOffersViewProps> = ({
  products,
  currentPharmacy,
  onOpenAddOffer,
  onToggleStatus,
  onDeleteOffer,
  onUpdateOffer,
  onOpenAuth,
  onGoBack,
  onGoToSalesOrders,
}) => {
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editPrice, setEditPrice] = useState('');
  const [editQty, setEditQty] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState('');
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  if (!currentPharmacy) {
    return (
      <div className="p-8 sm:p-12 text-center bg-white rounded-3xl border border-slate-200 text-slate-700 max-w-lg mx-auto space-y-4 my-8 shadow-xs">
        <div className="w-16 h-16 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600 mx-auto">
          <PackageCheck className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-slate-900">سوق البيع مخصص للصيدليات المرخصة</h2>
        <p className="text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
          لا يمكن عرض أو بيع الأدوية والرواكد بدون حساب صيدلية مسجل. أنشئ حساب صيدليتك الآن لتبدأ في إضافة العروض وتحقيق سيولة سريعة.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => onOpenAuth ? onOpenAuth('register') : onOpenAddOffer()}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition-colors shadow-sm shadow-red-500/20 cursor-pointer"
          >
            تسجيل صيدلية جديدة
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth ? onOpenAuth('login') : onOpenAddOffer()}
            className="w-full sm:w-auto px-6 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
          >
            تسجيل الدخول
          </button>
        </div>
      </div>
    );
  }

  // Filter products for the current pharmacy
  const myOffers = products.filter(
    p => currentPharmacy && p.sellerPharmacyId === currentPharmacy.pharmacyId && p.status !== 'deleted'
  );

  const activeCount = myOffers.filter(p => p.status === 'available' && p.quantity > 0).length;
  const pausedCount = myOffers.filter(p => p.status === 'paused').length;
  const soldOutCount = myOffers.filter(p => p.status === 'sold_out' || p.quantity === 0).length;

  const handleStartEdit = (prod: Product) => {
    setEditingProduct(prod);
    setEditPrice(String(prod.sellingPrice));
    setEditQty(String(prod.quantity));
    setEditNotes(prod.notes || '');
    setEditError('');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    const priceNum = parseFloat(editPrice);
    const qtyNum = parseInt(editQty, 10);

    if (isNaN(priceNum) || priceNum <= 0 || isNaN(qtyNum) || qtyNum < 0) {
      setEditError('يرجى إدخال أرقام صحيحة للسعر (أكبر من 0) والكمية (0 فأكثر)');
      return;
    }

    setEditError('');
    onUpdateOffer(editingProduct.productId, {
      sellingPrice: priceNum,
      quantity: qtyNum,
      notes: editNotes.trim() || undefined,
      status: qtyNum === 0 ? 'sold_out' : (editingProduct.status === 'sold_out' ? 'available' : editingProduct.status),
    });

    setEditingProduct(null);
  };

  return (
    <div className="space-y-6 pb-20 md:pb-8">
      
      {/* Title & Add Offer Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-3xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onGoBack ? onGoBack() : window.history.back()}
              className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-all cursor-pointer shrink-0"
              title="رجوع للصفحة السابقة"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <PackageCheck className="w-6 h-6 text-red-600" />
            <h1 className="text-xl sm:text-2xl font-black text-slate-900">عروضي المعروضة</h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            إدارة عروض <strong className="text-red-800">{currentPharmacy?.name || 'صيدليتك'}</strong> وتحديث الأسعار والكميات المتاحة
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onGoToSalesOrders && (
            <button
              type="button"
              onClick={onGoToSalesOrders}
              className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-xs transition-colors flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Store className="w-4 h-4" />
              <span>أنا بعت لمين؟ (بيانات المشترين والتوصيل) 📦</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAddOffer}
            className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-black text-xs shadow-sm shadow-red-500/20 transition-colors flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>+ أضف عرض جديد</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Badges */}
      <div className="grid grid-cols-3 gap-3">
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs text-center">
          <p className="text-xs text-slate-500 font-semibold">العروض النشطة</p>
          <p className="text-xl font-black text-red-600 mt-0.5">{activeCount}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs text-center">
          <p className="text-xs text-slate-500 font-semibold">موقوف مؤقتاً</p>
          <p className="text-xl font-black text-amber-600 mt-0.5">{pausedCount}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs text-center">
          <p className="text-xs text-slate-500 font-semibold">نفدت الكمية</p>
          <p className="text-xl font-black text-slate-400 mt-0.5">{soldOutCount}</p>
        </div>
      </div>

      {/* Offers Table / Cards List */}
      {myOffers.length === 0 ? (
        <div className="p-12 rounded-3xl bg-white border border-slate-200 text-center text-slate-400 space-y-3">
          <Package className="w-14 h-14 stroke-1 text-slate-300 mx-auto" />
          <h3 className="font-bold text-slate-700 text-base">لم تقم بإضافة أي عروض بعد</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            اعرض الأصناف الزائدة أو الرواكد لديك لتحقيق سيولة سريعة ومساعدة الصيدليات الأخرى في العثور على النواقص.
          </p>
          <button
            type="button"
            onClick={onOpenAddOffer}
            className="px-4 py-2.5 rounded-xl bg-red-600 text-white font-bold text-xs hover:bg-red-700 transition-colors inline-flex items-center gap-1.5 shadow-sm shadow-red-500/20"
          >
            <PlusCircle className="w-4 h-4" />
            <span>نشر أول عرض الآن</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {myOffers.map(offer => {
            const isPaused = offer.status === 'paused';
            const isSoldOut = offer.status === 'sold_out' || offer.quantity === 0;

            return (
              <div
                key={offer.productId}
                className={`p-4 rounded-2xl border transition-all bg-white shadow-xs ${
                  isSoldOut
                    ? 'border-slate-200 opacity-60'
                    : isPaused
                    ? 'border-amber-200 bg-amber-50/20'
                    : 'border-slate-200 hover:border-red-300'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  
                  {/* Product Info */}
                  <div className="flex items-center gap-3">
                    <img
                      src={offer.imageUrl}
                      alt={offer.name}
                      className="w-16 h-16 rounded-xl object-cover border border-slate-100 shrink-0"
                    />

                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-black text-slate-900">{offer.name}</h3>
                        
                        {/* Status Badge */}
                        {isSoldOut ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-100 text-rose-800">
                            نفدت الكمية
                          </span>
                        ) : isPaused ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800">
                            موقوف مؤقتاً
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                            نشط في السوق
                          </span>
                        )}
                      </div>

                      {/* Stock & Selling Details with dynamic decrement indicator */}
                      <div className="flex flex-wrap items-center gap-2.5 text-xs mt-1 text-slate-600">
                        <span className="font-bold text-red-900 bg-red-50 px-2 py-0.5 rounded-md border border-red-100">
                          المتاح: {offer.quantity} علبة
                        </span>

                        <span className="font-extrabold text-slate-900">
                          {offer.sellingPrice} ج.م للعلبة
                        </span>

                        {offer.discount > 0 && (
                          <span className="text-rose-600 font-bold text-[11px]">
                            (خصم {offer.discount}%)
                          </span>
                        )}
                      </div>

                      {offer.notes && (
                        <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">
                          ملاحظات: {offer.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons: تعديل العرض، إيقاف العرض، حذف العرض */}
                  <div className="flex items-center gap-2 self-end sm:self-center">
                    
                    {/* Edit */}
                    <button
                      type="button"
                      onClick={() => handleStartEdit(offer)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                      <span>تعديل</span>
                    </button>

                    {/* Pause / Resume */}
                    {!isSoldOut && (
                      <button
                        type="button"
                        onClick={() => onToggleStatus(offer.productId)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors flex items-center gap-1 ${
                          isPaused
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                        }`}
                        title={isPaused ? 'استئناف العرض في السوق' : 'إيقاف مؤقت'}
                      >
                        {isPaused ? (
                          <>
                            <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
                            <span>استئناف</span>
                          </>
                        ) : (
                          <>
                            <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                            <span>إيقاف</span>
                          </>
                        )}
                      </button>
                    )}

                    {/* Delete */}
                    <button
                      type="button"
                      onClick={() => setDeletingProduct(offer)}
                      className="p-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="حذف العرض"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>

                  </div>

                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Offer Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-black text-slate-900 text-base">
                تعديل العرض: {editingProduct.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 transition-colors"
                title="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3">
              {editError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  الكمية المتاحة (علب):
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={editQty}
                  onChange={e => setEditQty(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  سعر البيع المعروض (جنيه):
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.5"
                  required
                  value={editPrice}
                  onChange={e => setEditPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold text-red-800"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ملاحظات:
                </label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={e => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs shadow-sm shadow-red-500/20"
                >
                  حفظ التعديلات
                </button>
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Offer Confirmation Modal */}
      {deletingProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-5 space-y-4 shadow-2xl border border-slate-200 text-center animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="space-y-1.5">
              <h3 className="font-black text-slate-900 text-base">
                حذف الصنف من العروض
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                هل أنت متأكد من حذف عرض <span className="font-bold text-slate-800">«{deletingProduct.name}»</span> نهائياً من عروضك وسوق الدواء؟
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={async () => {
                  setIsDeleting(true);
                  try {
                    await onDeleteOffer(deletingProduct.productId);
                    setDeletingProduct(null);
                  } catch (e) {
                    console.error(e);
                  } finally {
                    setIsDeleting(false);
                  }
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs transition-colors shadow-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? (
                  <span>جاري الحذف...</span>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>نعم، احذف الصنف</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingProduct(null)}
                className="py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
