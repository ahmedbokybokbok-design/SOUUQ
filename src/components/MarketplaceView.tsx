import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Package, 
  Store, 
  Plus, 
  MapPin, 
  ArrowUpDown,
  Filter,
  X,
  ChevronRight
} from 'lucide-react';
import { Product, ProductCategory, Pharmacy, GroupedMedicineOffer, WarehouseProduct } from '../types';
import { ProductCard } from './ProductCard';

interface MarketplaceViewProps {
  products: Product[];
  currentPharmacy?: Pharmacy;
  groupedOffers?: GroupedMedicineOffer[];
  initialCategory?: ProductCategory | 'all' | 'app_offers';
  onSelectProduct: (product: Product) => void;
  onAddToCart: (product: Product, quantity: number) => boolean;
  onAddToCartFromWarehouse?: (whProduct: WarehouseProduct, quantity: number) => { success: boolean; error?: string };
  onOpenAddOffer: () => void;
  onGoToWarehouseMarket?: () => void;
  onGoBack?: () => void;
}

const CATEGORIES: { id: ProductCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'جميع التصنيفات' },
  { id: 'medicines', label: 'أدوية وبواقي' },
  { id: 'stagnant', label: 'رواكد عالية الخصم' },
  { id: 'cosmetics', label: 'كوزماتكس وتجميل' },
  { id: 'supplies', label: 'مستلزمات صيدلية' },
  { id: 'deals', label: 'عروض خاصة' },
];

export const MarketplaceView: React.FC<MarketplaceViewProps> = ({
  products,
  currentPharmacy,
  initialCategory = 'all',
  onSelectProduct,
  onAddToCart,
  onOpenAddOffer,
  onGoBack,
}) => {
  const [category, setCategory] = useState<ProductCategory | 'all'>(initialCategory === 'app_offers' ? 'all' : initialCategory);
  const [search, setSearch] = useState('');
  const [selectedGovernorate, setSelectedGovernorate] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'discount' | 'price-asc' | 'price-desc' | 'newest'>('discount');

  React.useEffect(() => {
    if (initialCategory && initialCategory !== 'app_offers') {
      setCategory(initialCategory);
    }
  }, [initialCategory]);

  // Extract unique governorates
  const availableGovernorates = useMemo(() => {
    const govs = new Set<string>();
    products.forEach(p => {
      if (p.sellerGovernorate && p.sellerGovernorate.trim()) {
        govs.add(p.sellerGovernorate.trim());
      }
    });
    return Array.from(govs);
  }, [products]);

  // Filter products
  const filtered = useMemo(() => {
    return products.filter(p => {
      if (p.status !== 'available' || p.quantity <= 0) return false;
      
      // Category filter
      if (category !== 'all') {
        if (category === 'stagnant') {
          const isStagnant = p.category === 'stagnant' || (p.discount && p.discount >= 25);
          if (!isStagnant) return false;
        } else if (category === 'deals') {
          const isDeal = p.category === 'deals' || (p.discount && p.discount >= 30);
          if (!isDeal) return false;
        } else if (p.category !== category) {
          return false;
        }
      }

      // Governorate filter
      if (selectedGovernorate !== 'all') {
        if (p.sellerGovernorate !== selectedGovernorate) return false;
      }

      // Search query
      if (search.trim()) {
        const q = search.toLowerCase().trim();
        const matchName = (p.name || '').toLowerCase().includes(q);
        const matchPharm = (p.sellerPharmacyName || '').toLowerCase().includes(q);
        const matchGov = (p.sellerGovernorate || '').toLowerCase().includes(q);
        const matchArea = (p.sellerArea || '').toLowerCase().includes(q);
        const matchNotes = (p.notes || '').toLowerCase().includes(q);
        return matchName || matchPharm || matchGov || matchArea || matchNotes;
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'price-asc') return a.sellingPrice - b.sellingPrice;
      if (sortBy === 'price-desc') return b.sellingPrice - a.sellingPrice;
      if (sortBy === 'discount') return (b.discount || 0) - (a.discount || 0);
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [products, category, selectedGovernorate, search, sortBy]);

  const hasActiveFilters = category !== 'all' || selectedGovernorate !== 'all' || search.trim() !== '' || sortBy !== 'discount';

  return (
    <div className="space-y-3.5 max-w-5xl mx-auto pb-24 md:pb-12" dir="rtl">
      
      {/* Compact Top Bar */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onGoBack ? onGoBack() : window.history.back()}
            className="p-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:text-purple-600 hover:border-purple-300 flex items-center justify-center shrink-0 cursor-pointer shadow-2xs transition-all"
            title="رجوع للصفحة السابقة"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
            <Store className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-black text-slate-900 leading-tight">
              أصناف الصيدليات (الرواكد)
            </h1>
            <p className="text-[11px] text-slate-500 font-mono">
              متوفر {filtered.length} صنف للتبادل
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenAddOffer}
          className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-purple-600 hover:bg-purple-700 active:scale-95 text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs shrink-0"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>+ عرض صنف</span>
        </button>
      </div>

      {/* Compact Filters & Dropdowns Bar */}
      <div className="bg-white rounded-2xl p-2.5 sm:p-3 border border-slate-200/90 shadow-2xs space-y-2">
        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="ابحث باسم الدواء، الصيدلية العارضة، أو المحافظة..."
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pr-9 pl-9 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-purple-600 transition-all"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* 3 Dropdown Menus: Categories, Governorate, Sorting */}
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
          {/* 1. قائمة التصنيفات المنسدلة */}
          <div className="relative">
            <select
              value={category}
              onChange={e => setCategory(e.target.value as any)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-800 font-bold focus:bg-white focus:outline-none focus:border-purple-600 cursor-pointer appearance-none truncate"
            >
              {CATEGORIES.map(c => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* 2. قائمة المحافظة المنسدلة */}
          <div className="relative">
            <select
              value={selectedGovernorate}
              onChange={e => setSelectedGovernorate(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-800 font-bold focus:bg-white focus:outline-none focus:border-purple-600 cursor-pointer appearance-none truncate"
            >
              <option value="all">كل المحافظات</option>
              <option value="القاهرة">القاهرة</option>
              <option value="الجيزة">الجيزة</option>
              <option value="الإسكندرية">الإسكندرية</option>
              <option value="القليوبية">القليوبية</option>
              <option value="الشرقية">الشرقية</option>
              <option value="الدقهلية">الدقهلية</option>
              <option value="الغربية">الغربية</option>
              <option value="المنوفية">المنوفية</option>
              <option value="أسيوط">أسيوط</option>
              {availableGovernorates.map(gov => (
                !['القاهرة', 'الجيزة', 'الإسكندرية', 'القليوبية', 'الشرقية', 'الدقهلية', 'الغربية', 'المنوفية', 'أسيوط'].includes(gov) && (
                  <option key={gov} value={gov}>{gov}</option>
                )
              ))}
            </select>
          </div>

          {/* 3. قائمة الترتيب المنسدلة */}
          <div className="relative">
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as any)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-xs text-slate-800 font-bold focus:bg-white focus:outline-none focus:border-purple-600 cursor-pointer appearance-none truncate"
            >
              <option value="discount">الأعلى خصماً</option>
              <option value="price-asc">الأقل سعراً</option>
              <option value="price-desc">الأعلى سعراً</option>
              <option value="newest">الأحدث نزولاً</option>
            </select>
          </div>
        </div>

        {/* Clear Filters helper button if active */}
        {hasActiveFilters && (
          <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100 text-slate-500">
            <span>تصفية مخصصة نشطة</span>
            <button
              type="button"
              onClick={() => {
                setCategory('all');
                setSelectedGovernorate('all');
                setSearch('');
                setSortBy('discount');
              }}
              className="text-purple-600 hover:text-purple-800 font-bold cursor-pointer"
            >
              إلغاء الفلاتر
            </button>
          </div>
        )}
      </div>

      {/* Products Grid */}
      {filtered.length === 0 ? (
        <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center text-slate-400 space-y-2">
          <Package className="w-10 h-10 mx-auto text-slate-300 stroke-[1.5]" />
          <h3 className="font-bold text-slate-800 text-sm">لا توجد أصناف مطابقة للبحث</h3>
          <p className="text-xs text-slate-500">
            جرّب تغيير التصنيف أو مسح البحث لعرض أصناف الصيدليات المتاحة.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
          {filtered.map(prod => (
            <ProductCard
              key={prod.productId}
              product={prod}
              currentPharmacy={currentPharmacy}
              onSelectProduct={onSelectProduct}
              onAddToCart={onAddToCart}
            />
          ))}
        </div>
      )}

    </div>
  );
};
