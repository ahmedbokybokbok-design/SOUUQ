import React, { useState, useEffect } from 'react';
import { X, Camera, Sparkles, AlertCircle, PlusCircle } from 'lucide-react';
import { ProductCategory, Pharmacy } from '../types';

interface AddOfferModalProps {
  currentPharmacy?: Pharmacy;
  onClose: () => void;
  onPublishOffer: (data: {
    name: string;
    category: ProductCategory;
    quantity: number;
    sellingPrice: number;
    originalPrice?: number;
    notes?: string;
    imageUrl?: string;
  }) => { success: boolean; error?: string };
}

const PRESET_IMAGES: Record<ProductCategory, string[]> = {
  medicines: [
    'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=500&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=500&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=500&auto=format&fit=crop&q=80',
  ],
  cosmetics: [
    'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=500&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1608248597359-0524458f7000?w=500&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=500&auto=format&fit=crop&q=80',
  ],
  supplies: [
    'https://images.unsplash.com/photo-1631815589968-fdb09a223b1e?w=500&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1603398938378-e54eab446dde?w=500&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1583947215259-38e31be8751f?w=500&auto=format&fit=crop&q=80',
  ],
  stagnant: [
    'https://images.unsplash.com/photo-1576073804218-1f072801c0ef?w=500&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1584017911766-d451b3d0e843?w=500&auto=format&fit=crop&q=80',
  ],
  deals: [
    'https://images.unsplash.com/photo-1550572017-ed200f5e6343?w=500&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1585435557343-3b092031a831?w=500&auto=format&fit=crop&q=80',
  ],
};

export const AddOfferModal: React.FC<AddOfferModalProps> = ({
  currentPharmacy,
  onClose,
  onPublishOffer,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('medicines');
  const [quantity, setQuantity] = useState<string>('10');
  const [originalPrice, setOriginalPrice] = useState<string>('');
  const [sellingPrice, setSellingPrice] = useState<string>('');
  const [discountPercent, setDiscountPercent] = useState<number>(0);
  const [notes, setNotes] = useState('');
  const [imageUrl, setImageUrl] = useState<string>(PRESET_IMAGES.medicines[0]);
  const [errorMessage, setErrorMessage] = useState('');

  // Auto-calculate discount percentage whenever prices change
  useEffect(() => {
    const orig = parseFloat(originalPrice);
    const sell = parseFloat(sellingPrice);
    if (!isNaN(orig) && !isNaN(sell) && orig > 0 && sell > 0 && orig > sell) {
      const disc = Math.round(((orig - sell) / orig) * 100);
      setDiscountPercent(disc);
    } else {
      setDiscountPercent(0);
    }
  }, [originalPrice, sellingPrice]);

  // Update default image when category changes if user hasn't customized
  const handleCategoryChange = (newCat: ProductCategory) => {
    setCategory(newCat);
    setImageUrl(PRESET_IMAGES[newCat][0]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!name.trim()) {
      setErrorMessage('يرجى إدخال اسم الصنف أو المستحضر');
      return;
    }

    const qtyNum = parseInt(quantity, 10);
    if (isNaN(qtyNum) || qtyNum <= 0) {
      setErrorMessage('يرجى تحديد كمية صحيحة أكبر من صفر');
      return;
    }

    const sellNum = parseFloat(sellingPrice);
    if (isNaN(sellNum) || sellNum <= 0) {
      setErrorMessage('يرجى تحديد سعر بيع صحيح');
      return;
    }

    const origNum = originalPrice.trim() ? parseFloat(originalPrice) : undefined;

    const result = onPublishOffer({
      name: name.trim(),
      category,
      quantity: qtyNum,
      sellingPrice: sellNum,
      originalPrice: origNum && origNum > 0 ? origNum : undefined,
      notes: notes.trim() || undefined,
      imageUrl,
    });

    if (!result.success) {
      setErrorMessage(result.error || 'حدث خطأ أثناء نشر العرض');
    } else {
      onClose();
    }
  };

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setImageUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150">
      <div 
        className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 relative my-auto max-h-[92vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div>
            <h2 className="text-lg font-black text-slate-900 flex items-center gap-1.5">
              <PlusCircle className="w-5 h-5 text-red-600" />
              إضافة عرض جديد في سوق الدواء
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              الصيدلية البائعة: <span className="font-bold text-purple-700">{currentPharmacy?.name || 'صيدليتك'}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-200/60 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 flex-1">
          
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Image Selection */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              صورة الصنف
            </label>

            <div className="flex items-center gap-3">
              <div className="relative w-24 h-24 rounded-2xl bg-slate-100 overflow-hidden border border-slate-200 shrink-0">
                <img src={imageUrl} alt="معاينة" className="w-full h-full object-cover" />
                <label 
                  htmlFor="offer-image-upload" 
                  className="absolute inset-0 bg-slate-900/40 hover:bg-slate-900/60 transition-colors flex flex-col items-center justify-center text-white cursor-pointer"
                  title="رفع صورة من جهازك"
                >
                  <Camera className="w-5 h-5 mb-0.5" />
                  <span className="text-[9px] font-bold">تغيير</span>
                </label>
                <input 
                  type="file" 
                  id="offer-image-upload" 
                  accept="image/*" 
                  onChange={handleImageFile} 
                  className="hidden" 
                />
              </div>

              <div className="flex-1 text-xs">
                <p className="font-bold text-slate-700 mb-1">أو اختر صورة جاهزة:</p>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_IMAGES[category].map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setImageUrl(img)}
                      className={`w-10 h-10 rounded-lg overflow-hidden border-2 transition-all ${
                        imageUrl === img ? 'border-red-600 ring-2 ring-red-200' : 'border-slate-200 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <img src={img} alt="نموذج" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-slate-400 mt-1">يمكنك رفع صورة الدواء من الكاميرا أو المعرض</p>
              </div>
            </div>
          </div>

          {/* Product Name */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              اسم الصنف بالكامل <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="مثلاً: بنادول إكسترا 500 مجم (علبة 24 قرص)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-red-500 focus:ring-2 focus:ring-red-100 text-sm transition-all"
            />
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              التصنيف <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
              {[
                { id: 'medicines', label: '💊 أدوية' },
                { id: 'cosmetics', label: '🧴 كوزماتكس' },
                { id: 'supplies', label: '🩹 مستلزمات' },
                { id: 'stagnant', label: '📦 رواكد' },
                { id: 'deals', label: '🔥 عروض' },
              ].map(cat => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(cat.id as ProductCategory)}
                  className={`py-2 px-1 text-center rounded-xl text-xs font-bold border transition-all ${
                    category === cat.id
                      ? 'bg-red-50 border-red-500 text-red-800 shadow-xs'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Quantity & Prices */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            
            {/* Available Quantity */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                الكمية المتاحة <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                required
                value={quantity}
                onChange={e => setQuantity(e.target.value)}
                placeholder="مثلاً: 20"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-red-500 focus:ring-2 focus:ring-red-100 text-sm font-bold"
              />
              <p className="text-[10px] text-slate-400 mt-0.5">علبة / باكت</p>
            </div>

            {/* Original Price */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                السعر الأصلي (اختياري)
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={originalPrice}
                onChange={e => setOriginalPrice(e.target.value)}
                placeholder="مثلاً: 150"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:border-red-500 focus:ring-2 focus:ring-red-100 text-sm"
              />
              <p className="text-[10px] text-slate-400 mt-0.5">سعر الجمهور / الفاتورة</p>
            </div>

            {/* Selling Price */}
            <div>
              <label className="block text-xs font-bold text-red-900 mb-1">
                سعر البيع المطلوب <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="1"
                step="0.5"
                required
                value={sellingPrice}
                onChange={e => setSellingPrice(e.target.value)}
                placeholder="مثلاً: 120"
                className="w-full px-3 py-2 rounded-xl border border-red-500 focus:border-red-600 focus:ring-2 focus:ring-red-200 text-sm font-black text-red-900 bg-red-50/40"
              />
              <p className="text-[10px] text-red-700 font-semibold mt-0.5">السعر المعروض للصيدليات</p>
            </div>

          </div>

          {/* Auto-Calculated Discount Banner */}
          {discountPercent > 0 && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs text-rose-800 font-bold">
                <Sparkles className="w-4 h-4 text-rose-600" />
                <span>تم احتساب نسبة الخصم تلقائياً:</span>
              </div>
              <span className="bg-rose-600 text-white font-black text-sm px-2.5 py-0.5 rounded-lg shadow-xs">
                خصم {discountPercent}%
              </span>
            </div>
          )}

          {/* Notes (Optional) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              ملاحظات الصنف (اختياري)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="مثلاً: العبوة سليمة — صلاحية 11/2026 — الكمية كاملة"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:border-red-500 focus:ring-2 focus:ring-red-100 text-xs"
            />
          </div>

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              className="w-full py-3.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 active:scale-98 text-white font-black text-sm shadow-md shadow-purple-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <PlusCircle className="w-5 h-5" />
              نشر العرض في سوق الدواء
            </button>
            <p className="text-[11px] text-center text-slate-400 mt-2">
              سيظهر العرض فوراً لجميع الصيدليات المسجلة بالمنصة
            </p>
          </div>

        </form>
      </div>
    </div>
  );
};
