import React, { useState } from 'react';
import { 
  Search, 
  Package, 
  Pill, 
  ShoppingCart,
  X,
  Minus,
  Plus,
  ChevronRight
} from 'lucide-react';
import { GroupedMedicineOffer, Warehouse, WarehouseProduct, Pharmacy } from '../types';
import { WarehouseComparisonModal } from './WarehouseComparisonModal';

interface WarehouseMarketViewProps {
  groupedOffers: GroupedMedicineOffer[];
  warehouses: Warehouse[];
  currentPharmacy?: Pharmacy;
  onAddToCartFromWarehouse: (whProduct: WarehouseProduct, quantity: number) => { success: boolean; error?: string };
  onGoToStagnantMarket?: () => void;
  onGoBack?: () => void;
}

// Comprehensive Arabic commercial names mapping for medicines
const ARABIC_MEDICINE_NAMES: Record<string, string> = {
  'panadol extra': 'بانادول إكسترا 500 مجم (أحمر)',
  'panadol advance': 'بانادول أدفانس 500 مجم (أزرق)',
  'panadol cold': 'بانادول كولد آند فلو (أصفر)',
  'panadol': 'بانادول مسكن وخافض للحرارة',
  'augmentin 1gm': 'أوجمنتين 1 جم مضاد حيوي (14 قرص)',
  'augmentin 1g': 'أوجمنتين 1 جم مضاد حيوي (14 قرص)',
  'augmentin 625': 'أوجمنتين 625 مجم (14 قرص)',
  'augmentin 457': 'أوجمنتين 457 مجم شراب للأطفال',
  'augmentin': 'أوجمنتين مضاد حيوي واسع المجال',
  'concor 5mg': 'كونكور 5 مجم لعلاج الضغط (30 قرص)',
  'concor 10mg': 'كونكور 10 مجم لعلاج الضغط',
  'concor 2.5mg': 'كونكور 2.5 مجم لعلاج الضغط',
  'concor': 'كونكور أقراص لتنظيم ضربات القلب والضغط',
  'cataflam 50mg': 'كتافلام 50 مجم مسكن ومضاد للالتهاب (20 قرص)',
  'cataflam': 'كتافلام مسكن ومضاد للالتهاب',
  'cefotax 1gm': 'سيفوتاكس 1 جم حقن فيال مضاد حيوي',
  'cefotax': 'سيفوتاكس حقن فيال',
  'ketolac ampoules': 'كيتولاك 5 أمبولات حقن مسكن قوي',
  'ketolac': 'كيتولاك أمبولات مسكن',
  'antinal 200mg': 'أنتينال 200 مجم مطهر معوي (24 كبسولة)',
  'antinal': 'أنتينال 200 مجم مطهر معوي',
  'brufen 400mg': 'بروفين 400 مجم أقراص مسكنة (30 قرص)',
  'brufen 600mg': 'بروفين 600 مجم أقراص مسكنة (30 قرص)',
  'brufen': 'بروفين أقراص مسكن ومضاد للالتهاب',
  'vitamin c 1000': 'فيتامين سي 1000 مجم فوار للمناعة (12 قرص)',
  'vitamin c': 'فيتامين سي فوار',
  'voltaren 100mg': 'فولتارين 100 مجم لبوس مسكن',
  'voltaren 75mg': 'فولتارين 75 مجم أمبولات حقن',
  'voltaren': 'فولتارين مسكن ومضاد للروماتيزم',
  'congestal': 'كونجستال أقراص لنزلات البرد والرشح (20 قرص)',
  'amrizole 500mg': 'أمريزول 500 مجم مضاد بكتيري وطفيلي (20 قرص)',
  'amrizole': 'أمريزول مطهر ومضاد للطفيليات',
  'flagyl 500mg': 'فلاجيل 500 مجم مطهر ومضاد حيوي',
  'flagyl': 'فلاجيل مطهر معوي ومضاد حيوي',
  'ketofan 50mg': 'كيتوفان 50 مجم كبسول مسكن للألم',
  'ketofan': 'كيتوفان كبسول مسكن',
  'otrivin adult': 'أوتريفين بخاخ أنف للكبار (مزيل للاحتقان)',
  'otrivin child': 'أوتريفين نقط أنف للأطفال',
  'otrivin': 'أوتريفين بخاخ للأنف',
  'zithrokan 500mg': 'زيثروكان 500 مجم مضاد حيوي (3 كبسولات)',
  'zithrokan': 'زيثروكان مضاد حيوي واسع المجال',
  'c-retard 500mg': 'سي ريتارد 500 مجم كبسولات فيتامين سي',
  'c-retard': 'سي ريتارد فيتامين سي ممتد المفعول',
  'omega 3 plus': 'أوميجا 3 بلس كبسول مكمل غذائي لصحة القلب',
  'omega 3': 'أوميجا 3 مكمل غذائي',
  'alphintern': 'ألفا إنترن أقراص لعلاج التورم والالتهاب (30 قرص)',
  'nexium 40mg': 'نيكسيوم 40 مجم لعلاج الحموضة وقرحة المعدة',
  'nexium 20mg': 'نيكسيوم 20 مجم لعلاج الحموضة',
  'nexium': 'نيكسيوم لعلاج الحموضة والارتجاع',
  'controloc 40mg': 'كنترولوك 40 مجم لعلاج قرحة المعدة والارتجاع',
  'controloc 20mg': 'كنترولوك 20 مجم لعلاج الحموضة',
  'controloc': 'كنترولوك لعلاج قرحة المعدة',
  'telfast 180mg': 'تلفاست 180 مجم مضاد للحساسية والرشح',
  'telfast 120mg': 'تلفاست 120 مجم مضاد للحساسية',
  'telfast': 'تلفاست أقراص مضاد للحساسية',
  'claritin 10mg': 'كلاريتين 10 مجم أقراص لعلاج الحساسية',
  'claritin': 'كلاريتين مضاد للحساسية',
};

const getArabicDisplayName = (name: string): string => {
  if (!name) return 'صنف دوائي';
  const lower = name.toLowerCase().trim();
  for (const [key, ar] of Object.entries(ARABIC_MEDICINE_NAMES)) {
    if (lower.includes(key)) {
      return ar;
    }
  }
  return name;
};

export const WarehouseMarketView: React.FC<WarehouseMarketViewProps> = ({
  groupedOffers,
  warehouses,
  currentPharmacy,
  onAddToCartFromWarehouse,
  onGoBack,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'lowest_price' | 'highest_discount' | 'highest_stock'>('lowest_price');
  const [selectedMedicineForCompare, setSelectedMedicineForCompare] = useState<GroupedMedicineOffer | null>(null);
  
  // Requested quantities for each medicine item
  const [quantities, setQuantities] = useState<Record<string, number>>({});

  const getQty = (code: string) => quantities[code] || 1;
  const setQty = (code: string, val: number) => {
    setQuantities(prev => ({ ...prev, [code]: Math.max(1, Math.min(999, val)) }));
  };

  // ولما أدوس على الطلب يجيبلي واجهة المقارنة
  const handleOrder = (e: React.MouseEvent, med: GroupedMedicineOffer) => {
    e.stopPropagation();
    setSelectedMedicineForCompare(med);
  };

  // Filter grouped offers
  const filteredOffers = groupedOffers.filter(item => {
    if (selectedWarehouseId !== 'all') {
      const hasWh = item.offers.some(o => o.warehouseId === selectedWarehouseId);
      if (!hasWh) return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchName = item.name.toLowerCase().includes(q);
      const matchArabic = getArabicDisplayName(item.name).toLowerCase().includes(q);
      const matchCode = (item.productCode || '').toLowerCase().includes(q);
      const matchBarcode = (item.barcode || '').includes(q);
      const matchCompany = item.companyName.toLowerCase().includes(q);
      const matchWh = item.offers.some(o => o.warehouseName.toLowerCase().includes(q));
      return matchName || matchArabic || matchCode || matchBarcode || matchCompany || matchWh;
    }
    return true;
  });

  // Sort
  const sortedOffers = [...filteredOffers].sort((a, b) => {
    if (sortBy === 'lowest_price') return a.bestNetPrice - b.bestNetPrice;
    if (sortBy === 'highest_discount') return b.highestDiscount - a.highestDiscount;
    if (sortBy === 'highest_stock') return b.totalStockAvailable - a.totalStockAvailable;
    return a.name.localeCompare(b.name, 'ar');
  });

  return (
    <div className="space-y-2.5 pb-24 sm:pb-16 max-w-3xl mx-auto w-full px-1" dir="rtl">
      
      {/* 1. Top bar with Back Button and Suppliers label */}
      <div className="flex items-center justify-between px-1 pt-0.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onGoBack ? onGoBack() : window.history.back()}
            className="p-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:text-sky-600 hover:border-sky-300 flex items-center gap-1 text-xs font-bold transition-all cursor-pointer shadow-2xs"
            title="رجوع للصفحة السابقة"
          >
            <ChevronRight className="w-4 h-4" />
            <span>رجوع</span>
          </button>
          <span className="text-slate-300">|</span>
          <h1 className="text-xs font-bold text-slate-600 tracking-tight">شراء الأدوية من المخازن</h1>
        </div>
        <span className="text-[11px] text-slate-400 font-mono">
          {sortedOffers.length} صنف متاح
        </span>
      </div>

      {/* 2. Comparison & Filter Bar (بار المقارنة أول حاجة يشوفها الصيدلي) */}
      <div className="bg-white rounded-2xl p-2.5 sm:p-3 border border-slate-200/90 shadow-2xs space-y-2">
        {/* Search bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="ابحث باسم الدواء (عربي/إنجليزي)، الكود، أو الشركة..."
            className="w-full pr-9 pl-9 py-2.5 rounded-xl border border-slate-200/90 bg-slate-50/70 text-slate-900 text-xs sm:text-sm focus:bg-white focus:border-sky-500 focus:outline-none shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Dropdown Filters (المخازن والترتيب في مقاس الموبايل تماماً) */}
        <div className="grid grid-cols-2 gap-2">
          {/* Warehouse Comparison Dropdown */}
          <div className="relative">
            <select
              value={selectedWarehouseId}
              onChange={e => setSelectedWarehouseId(e.target.value)}
              className="w-full bg-slate-50/80 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-800 font-bold focus:bg-white focus:outline-none focus:border-sky-500 cursor-pointer appearance-none truncate shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)]"
            >
              <option value="all">جميع المخازن (مقارنة)</option>
              {warehouses.map(w => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </div>

          {/* Sort Dropdown */}
          <div className="relative">
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as any)}
              className="w-full bg-slate-50/80 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-800 font-bold focus:bg-white focus:outline-none focus:border-sky-500 cursor-pointer appearance-none truncate shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)]"
            >
              <option value="lowest_price">الأقل سعراً</option>
              <option value="highest_discount">الأعلى خصماً</option>
              <option value="highest_stock">الأكثر توافراً</option>
            </select>
          </div>
        </div>
      </div>

      {/* 3. قائمة الأصناف في مقاس شاشة الموبايل تماماً مع تصميم 3D فاخر */}
      {sortedOffers.length === 0 ? (
        <div className="p-8 text-center bg-white rounded-2xl border border-slate-200 text-slate-700 space-y-2 card-3d">
          <Package className="w-8 h-8 text-slate-300 mx-auto" />
          <h3 className="text-sm font-black text-slate-800">لم يتم العثور على أصناف تطابق البحث</h3>
          <button
            type="button"
            onClick={() => { setSearchQuery(''); setSelectedWarehouseId('all'); }}
            className="btn-3d-glass px-4 py-2 rounded-xl text-xs font-black text-slate-800 cursor-pointer"
          >
            إعادة ضبط البحث
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {sortedOffers.map(med => {
            const currentQty = getQty(med.productCode);
            const arabicName = getArabicDisplayName(med.name);
            const publicPrice = Number(med.bestPriceOffer?.sellingPrice) || 0;
            const netPrice = Number(med.bestNetPrice) || 0;

            return (
              <div
                key={med.productCode}
                onClick={() => setSelectedMedicineForCompare(med)}
                className="card-3d rounded-2xl p-3.5 sm:p-4 hover:border-sky-400 cursor-pointer group space-y-2.5"
              >
                {/* السطر الأول: الاسم بالعربي وجنبه الخصم مع أيقونة 3D */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {/* أيقونة دوائية 3D مع لمعان ناعم */}
                    <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-gradient-to-br from-sky-400 via-sky-500 to-indigo-600 p-[1.5px] shadow-[0_3px_10px_rgba(2,132,199,0.3)] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <div className="w-full h-full bg-gradient-to-b from-white/20 to-black/10 rounded-[14px] flex items-center justify-center text-white">
                        <Pill className="w-4 h-4 sm:w-5 sm:h-5 drop-shadow-xs" />
                      </div>
                    </div>

                    <div className="min-w-0 pr-0.5">
                      {/* الاسم بالعربي */}
                      <h3 className="text-xs sm:text-sm font-black text-slate-900 group-hover:text-sky-700 transition-colors leading-snug truncate">
                        {arabicName}
                      </h3>
                      {/* الاسم التجاري والشركة */}
                      <p className="text-[10px] sm:text-[11px] text-slate-400 truncate mt-0.5 font-medium" dir="ltr">
                        {med.name} • {med.companyName}
                      </p>
                    </div>
                  </div>

                  {/* وجنبه الخصم بشارة 3D ممتلئة */}
                  <span className="shrink-0 px-2.5 py-1 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-black text-xs font-mono shadow-[0_3px_8px_rgba(16,185,129,0.35)] border-t border-white/30">
                    خصم {med.highestDiscount}%
                  </span>
                </div>

                {/* السطر الثاني: وتحته سعر الجمهور وجنبه زر العدد وجنبه الطلب */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  
                  {/* سعر الجمهور (والصافي) */}
                  <div className="shrink-0">
                    <div className="text-xs text-slate-600 font-bold leading-tight">
                      <span className="text-slate-400 text-[11px]">الجمهور: </span>
                      <span className="font-mono text-slate-900 font-black">{publicPrice.toFixed(1)} ج</span>
                    </div>
                    <div className="text-[11px] text-emerald-700 font-bold font-mono mt-0.5 leading-tight">
                      <span className="text-slate-400 text-[10px]">الصافي: </span>
                      <span className="font-black">{netPrice.toFixed(1)} ج</span>
                    </div>
                  </div>

                  {/* وجنبه زر العدد (stepper) 3D مجسم */}
                  <div 
                    className="flex items-center border border-slate-200/90 rounded-xl bg-gradient-to-b from-slate-50 to-slate-100/90 p-0.5 shrink-0 shadow-[inset_0_1px_2px_rgba(0,0,0,0.04),0_2px_6px_rgba(0,0,0,0.03)]"
                    onClick={e => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => setQty(med.productCode, currentQty - 1)}
                      disabled={currentQty <= 1}
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-700 bg-white/80 hover:bg-white shadow-2xs active:scale-90 disabled:opacity-30 transition-all cursor-pointer"
                      aria-label="تقليل العدد"
                    >
                      <Minus className="w-3 h-3 stroke-[2.5]" />
                    </button>

                    <span className="w-7 text-center font-black text-xs text-slate-900 font-mono">
                      {currentQty}
                    </span>

                    <button
                      type="button"
                      onClick={() => setQty(med.productCode, currentQty + 1)}
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-700 bg-white/80 hover:bg-white shadow-2xs active:scale-90 transition-all cursor-pointer"
                      aria-label="زيادة العدد"
                    >
                      <Plus className="w-3 h-3 stroke-[2.5]" />
                    </button>
                  </div>

                  {/* وجنبه الطلب: زر 3D أحمر بلمعان وبروز ثلاثي الأبعاد */}
                  <button
                    type="button"
                    onClick={e => handleOrder(e, med)}
                    className="btn-3d-rose px-4 py-2 rounded-xl text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <ShoppingCart className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>طلب</span>
                  </button>

                </div>
              </div>
            );
          })}

          {/* تذييل لطيف في نهاية الأصناف لتأكيد إجمالي المعروض وتوفير وسع تحت */}
          <div className="py-3.5 px-4 card-3d rounded-2xl text-center text-xs text-slate-600 font-bold flex items-center justify-center gap-2">
            <Package className="w-4 h-4 text-sky-600" />
            <span>إجمالي الأصناف المتاحة: {sortedOffers.length} صنف دوائي</span>
          </div>
        </div>
      )}

      {/* Comparison Modal when row or order clicked */}
      {selectedMedicineForCompare && (
        <WarehouseComparisonModal
          medicine={selectedMedicineForCompare}
          initialQuantity={getQty(selectedMedicineForCompare.productCode)}
          currentPharmacy={currentPharmacy}
          onClose={() => setSelectedMedicineForCompare(null)}
          onAddToCartFromWarehouse={onAddToCartFromWarehouse}
        />
      )}

      {/* مساحة فراغ إضافية مريحة في الأسفل لضمان عدم ملامسة شريط التنقل */}
      <div className="h-12 w-full" aria-hidden="true" />

    </div>
  );
};
