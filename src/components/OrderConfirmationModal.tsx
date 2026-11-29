import React, { useState } from 'react';
import { 
  X, 
  Building2, 
  MapPin, 
  Truck, 
  ShieldCheck, 
  CheckCircle2, 
  AlertCircle, 
  CreditCard,
  Banknote,
  ChevronRight,
  ChevronLeft,
  Split,
  FileText
} from 'lucide-react';
import { CartItem, Pharmacy, Order } from '../types';

interface OrderConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  buyerPharmacy?: Pharmacy;
  onConfirmOrder: (deliveryNotes: string) => Promise<{ 
    success: boolean; 
    error?: string; 
    createdOrders?: Order[]; 
    purchaseGroupId?: string; 
    invoiceCount?: number;
  }> | { 
    success: boolean; 
    error?: string; 
    createdOrders?: Order[]; 
    purchaseGroupId?: string; 
    invoiceCount?: number;
  };
  onSuccess: (orders: Order[], purchaseGroupId?: string) => void;
}

export const OrderConfirmationModal: React.FC<OrderConfirmationModalProps> = ({
  isOpen,
  onClose,
  cartItems,
  buyerPharmacy,
  onConfirmOrder,
  onSuccess,
}) => {
  // 4 Steps: 1 (السلة / مراجعة) -> 2 (البيانات) -> 3 (الدفع) -> 4 (تأكيد)
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'credit'>('cash');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  if (!isOpen) return null;

  // Group items by vendor
  const groupedByVendor: Record<string, { 
    name: string; 
    type: 'warehouse' | 'pharmacy';
    area: string;
    items: CartItem[]; 
    subtotal: number;
  }> = {};

  for (const item of cartItems) {
    const isWarehouse = item.sourceType === 'warehouse';
    const vendorId = isWarehouse ? (item.warehouseId || item.sellerPharmacyId) : item.sellerPharmacyId;
    const vendorName = isWarehouse ? (item.warehouseName || item.sellerPharmacyName) : item.sellerPharmacyName;
    const itemArea = item.sellerArea || (isWarehouse ? 'المستودع الرئيسي' : 'صيدلية');

    if (!groupedByVendor[vendorId]) {
      groupedByVendor[vendorId] = {
        name: vendorName,
        type: isWarehouse ? 'warehouse' : 'pharmacy',
        area: itemArea,
        items: [],
        subtotal: 0,
      };
    }
    groupedByVendor[vendorId].items.push(item);
    groupedByVendor[vendorId].subtotal += item.price * item.quantity;
  }

  const vendorCount = Object.keys(groupedByVendor).length;
  const grandTotal = cartItems.reduce((acc, curr) => acc + curr.price * curr.quantity, 0);
  const totalItemsCount = cartItems.reduce((acc, curr) => acc + curr.quantity, 0);

  const handleConfirm = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const res = await onConfirmOrder(deliveryNotes);
      if (res.success && res.createdOrders) {
        setIsSubmitting(false);
        onSuccess(res.createdOrders, res.purchaseGroupId);
      } else {
        setErrorMessage(res.error || 'تعذر إرسال الطلب، يرجى المحاولة لاحقاً');
        setIsSubmitting(false);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'حدث خطأ غير متوقع أثناء إرسال الطلب');
      setIsSubmitting(false);
    }
  };

  const stepsList = [
    { num: 1, title: 'السلة' },
    { num: 2, title: 'البيانات' },
    { num: 3, title: 'الدفع' },
    { num: 4, title: 'تأكيد' }
  ];

  return (
    <div 
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
      dir="rtl"
    >
      <div className="fixed inset-0" onClick={onClose} />

      <div 
        className="relative z-10 bg-white rounded-t-3xl sm:rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-100 bg-white flex items-center justify-between shrink-0">
          <h2 className="text-base font-black text-slate-900">
            إتمام طلب الشراء
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Checkout Progress Indicator: السلة → البيانات → الدفع → تأكيد */}
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-100 shrink-0">
          <div className="flex items-center justify-between max-w-xs mx-auto">
            {stepsList.map((step, idx) => {
              const isActive = currentStep === step.num;
              const isPast = currentStep > step.num;
              return (
                <React.Fragment key={step.num}>
                  <div className="flex flex-col items-center gap-1">
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black transition-colors ${
                      isActive 
                        ? 'bg-purple-600 text-white shadow-xs' 
                        : isPast 
                        ? 'bg-emerald-600 text-white' 
                        : 'bg-slate-200 text-slate-500'
                    }`}>
                      {isPast ? <CheckCircle2 className="w-4 h-4" /> : step.num}
                    </div>
                    <span className={`text-[10px] font-bold ${isActive ? 'text-purple-700' : isPast ? 'text-emerald-700' : 'text-slate-400'}`}>
                      {step.title}
                    </span>
                  </div>
                  {idx < stepsList.length - 1 && (
                    <div className={`flex-1 h-0.5 mx-1 mb-3.5 transition-colors ${isPast ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="mx-4 mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2 shrink-0">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span className="font-bold">{errorMessage}</span>
          </div>
        )}

        {/* Step Content */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
          
          {/* STEP 1: مراجعة أصناف وموزعي السلة */}
          {currentStep === 1 && (
            <div className="space-y-3">
              <div className="text-xs text-slate-500 flex items-center justify-between">
                <span>مراجعة الطلبات حسب الموزع:</span>
                <span className="font-bold text-slate-800">{vendorCount} طلبات منفصلة</span>
              </div>

              {Object.entries(groupedByVendor).map(([vId, vendor]) => (
                <div key={vId} className="p-3.5 rounded-2xl border border-slate-200 bg-white shadow-2xs space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-1.5 font-black text-xs text-slate-900">
                      <Building2 className="w-4 h-4 text-purple-600" />
                      <span>{vendor.name}</span>
                    </div>
                    <span className="font-mono font-black text-purple-700 text-xs">
                      {vendor.subtotal.toFixed(2)} ج.م
                    </span>
                  </div>

                  <div className="divide-y divide-slate-50 text-xs">
                    {vendor.items.map(item => (
                      <div key={item.productId} className="py-1.5 flex items-center justify-between">
                        <span className="text-slate-800 truncate max-w-[200px]">{item.name}</span>
                        <div className="text-slate-500 font-mono text-[11px]">
                          {item.quantity} × {item.price.toFixed(2)} = <strong className="text-slate-800">{(item.price * item.quantity).toFixed(2)}</strong>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* STEP 2: بيانات التوصيل */}
          {currentStep === 2 && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-purple-50/50 border border-purple-100 space-y-2">
                <div className="flex items-center gap-2 text-xs font-black text-purple-900">
                  <MapPin className="w-4 h-4 text-purple-600" />
                  <span>عنوان التوصيل (الصيدلية المستلمة)</span>
                </div>
                <div className="text-xs text-slate-700 font-bold">
                  {buyerPharmacy?.name || 'صيدليتك'}
                </div>
                <div className="text-xs text-slate-500">
                  {buyerPharmacy?.address || 'العنوان المسجل للصيدلية'} • {buyerPharmacy?.area || 'المنطقة'}
                </div>
                <div className="text-xs text-slate-500 font-mono">
                  الهاتف: {buyerPharmacy?.phone || '01000000000'}
                </div>
              </div>

              <div>
                <label className="block text-xs font-black text-slate-800 mb-1.5">
                  ملاحظات للمندوب أو الموزع (اختياري):
                </label>
                <textarea
                  value={deliveryNotes}
                  onChange={e => setDeliveryNotes(e.target.value)}
                  placeholder="مثال: يرجى التوصيل قبل الساعة 4 مساءً أو الاتصال عند الوصول..."
                  rows={3}
                  className="w-full p-3 rounded-xl border border-slate-200 focus:border-purple-600 focus:ring-1 focus:ring-purple-600 text-xs outline-none resize-none"
                />
              </div>
            </div>
          )}

          {/* STEP 3: طريقة الدفع */}
          {currentStep === 3 && (
            <div className="space-y-3">
              <span className="text-xs font-black text-slate-800 block">اختر وسيلة الدفع:</span>

              <label 
                className={`p-3.5 rounded-2xl border flex items-center justify-between cursor-pointer transition-all ${
                  paymentMethod === 'cash' ? 'border-purple-600 bg-purple-50/40 ring-1 ring-purple-600' : 'border-slate-200'
                }`}
                onClick={() => setPaymentMethod('cash')}
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                    <Banknote className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-black text-slate-900 block">الدفع نقدًا عند الاستلام</span>
                    <span className="text-[11px] text-slate-500">سداد الفاتورة لمندوب التوصيل نقدًا</span>
                  </div>
                </div>
                <input 
                  type="radio" 
                  name="payment" 
                  checked={paymentMethod === 'cash'} 
                  onChange={() => setPaymentMethod('cash')}
                  className="accent-purple-600"
                />
              </label>

              <label 
                className={`p-3.5 rounded-2xl border flex items-center justify-between cursor-pointer transition-all ${
                  paymentMethod === 'credit' ? 'border-purple-600 bg-purple-50/40 ring-1 ring-purple-600' : 'border-slate-200'
                }`}
                onClick={() => setPaymentMethod('credit')}
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center">
                    <CreditCard className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xs font-black text-slate-900 block">حساب آجل معتمد للمخزن</span>
                    <span className="text-[11px] text-slate-500">خصم من رصيد الصيدلية المفتوح لدى المورد</span>
                  </div>
                </div>
                <input 
                  type="radio" 
                  name="payment" 
                  checked={paymentMethod === 'credit'} 
                  onChange={() => setPaymentMethod('credit')}
                  className="accent-purple-600"
                />
              </label>
            </div>
          )}

          {/* STEP 4: ملخص وتأكيد */}
          {currentStep === 4 && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div className="flex items-center justify-between text-slate-500">
                  <span>عدد الطلبات المُنشأة:</span>
                  <strong className="text-slate-900">{vendorCount} طلب</strong>
                </div>
                <div className="flex items-center justify-between text-slate-500">
                  <span>إجمالي القطع:</span>
                  <strong className="text-slate-900 font-mono">{totalItemsCount} قطعة</strong>
                </div>
                <div className="flex items-center justify-between text-slate-500">
                  <span>طريقة الدفع:</span>
                  <strong className="text-slate-900">{paymentMethod === 'cash' ? 'نقدًا عند الاستلام' : 'آجل معتمد'}</strong>
                </div>
                <div className="flex items-center justify-between text-sm font-black text-slate-900 pt-2 border-t border-slate-200">
                  <span>الإجمالي النهائي:</span>
                  <span className="text-lg text-purple-700 font-mono">{grandTotal.toFixed(2)} ج.م</span>
                </div>
              </div>

              <div className="text-[11px] text-slate-500 bg-teal-50 border border-teal-200 p-3 rounded-xl flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
                <span>سيتم إرسال إشعار فوري للموزعين وربط الفواتير بأنظمة المخازن مباشرة.</span>
              </div>
            </div>
          )}

        </div>

        {/* Footer Navigation */}
        <div className="p-4 bg-white border-t border-slate-100 flex items-center gap-3 shrink-0">
          {currentStep > 1 && (
            <button
              type="button"
              onClick={() => setCurrentStep(prev => (prev - 1) as any)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
            >
              السابق
            </button>
          )}

          {currentStep < 4 ? (
            <button
              type="button"
              onClick={() => setCurrentStep(prev => (prev + 1) as any)}
              className="flex-1 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-black flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>المتابعة ({currentStep === 1 ? 'البيانات' : currentStep === 2 ? 'الدفع' : 'مراجعة'})</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConfirm}
              disabled={isSubmitting}
              className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-md disabled:opacity-50"
            >
              {isSubmitting ? (
                <span>جاري إرسال الطلبات...</span>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>تأكيد وإرسال طلبات الشراء ({grandTotal.toFixed(2)} ج.م)</span>
                </>
              )}
            </button>
          )}
        </div>

      </div>
    </div>
  );
};
