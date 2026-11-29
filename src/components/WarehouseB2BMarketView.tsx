import React, { useState, useMemo } from 'react';
import {
  Building2,
  Search,
  Truck,
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  AlertCircle,
  X,
  Download,
  ChevronLeft,
  Package,
  Trash2,
  ClipboardList,
  Phone,
  MapPin,
  Store,
  Plus,
} from 'lucide-react';
import { Warehouse, WarehouseProduct, Order, OrderStatus } from '../types';
import { store } from '../services/marketplaceStore';
import {
  ParsedWarehouseExcelItem,
  parseWarehouseExcelFile,
  parseWarehouseExcelText,
  downloadWarehouseExcelTemplate,
} from '../utils/excelWarehouseParser';

interface WarehouseB2BMarketViewProps {
  currentWarehouse: Warehouse;
  warehouses: Warehouse[];
  warehouseProducts?: WarehouseProduct[];
  orders?: Order[];
  onOrderCreated?: (order: Order) => void;
  onGoToHome?: () => void;
  onGoToPortal?: () => void;
}

const B2B_STATUS_META: Record<string, { label: string; badgeClass: string }> = {
  pending: { label: 'بانتظار التأكيد', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  confirmed: { label: 'مؤكد', badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  invoiced: { label: 'مفوتر', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  processing: { label: 'قيد التجهيز', badgeClass: 'bg-blue-50 text-blue-800 border-blue-200' },
  shipping: { label: 'جاري الشحن', badgeClass: 'bg-sky-50 text-sky-800 border-sky-200' },
  delivered: { label: 'تم التسليم', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  completed: { label: 'مكتمل', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  rejected: { label: 'مرفوض', badgeClass: 'bg-rose-50 text-rose-800 border-rose-200' },
  cancelled: { label: 'ملغي', badgeClass: 'bg-slate-100 text-slate-600 border-slate-200' },
};

export const WarehouseB2BMarketView: React.FC<WarehouseB2BMarketViewProps> = ({
  currentWarehouse,
  warehouses,
  warehouseProducts,
  orders,
  onOrderCreated,
  onGoToHome,
  onGoToPortal,
}) => {
  const [innerTab, setInnerTab] = useState<'buy' | 'my-sheet' | 'b2b-orders'>('buy');
  const [search, setSearch] = useState('');
  const [mySheetSearch, setMySheetSearch] = useState('');
  const [selectedSellerWh, setSelectedSellerWh] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'discount' | 'price' | 'stock'>('discount');

  // B2B Order Modal
  const [selectedB2BProduct, setSelectedB2BProduct] = useState<WarehouseProduct | null>(null);
  const [orderQty, setOrderQty] = useState<number>(10);
  const [orderNotes, setOrderNotes] = useState('شحن مبرد واستلام بمقر المستودع الرئيسي');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Real Excel Sheet Modal for Current Warehouse
  const [isExcelModalOpen, setIsExcelModalOpen] = useState(false);
  const [excelInputText, setExcelInputText] = useState('');
  const [selectedFileName, setSelectedFileName] = useState('');
  const [parsedExcelItems, setParsedExcelItems] = useState<ParsedWarehouseExcelItem[]>([]);
  const [excelParseError, setExcelParseError] = useState<string | null>(null);
  const [isUploadingBatch, setIsUploadingBatch] = useState(false);

  // Order sub-filter inside b2b-orders
  const [ordersDirection, setOrdersDirection] = useState<'outgoing' | 'incoming'>('outgoing');

  // Toast
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Use reactive props when provided, falling back to store
  const allWhProducts = warehouseProducts ?? store.getWarehouseProducts();
  const allOrders = orders ?? store.getOrders();

  const activeWarehouseIds = useMemo(() => {
    return new Set(warehouses.filter(w => w.status === 'active').map(w => w.id));
  }, [warehouses]);

  // Filter other warehouses' B2B products
  const filteredProducts = useMemo(() => {
    return allWhProducts
      .filter(p => {
        if (p.status !== 'available' || p.quantity <= 0) return false;
        if (!activeWarehouseIds.has(p.warehouseId)) return false;
        if (p.warehouseId === currentWarehouse.id) return false;
        if (selectedSellerWh !== 'all' && p.warehouseId !== selectedSellerWh) return false;

        if (search.trim()) {
          const q = search.toLowerCase().trim();
          const mName = (p.name || '').toLowerCase().includes(q);
          const mWh = (p.warehouseName || '').toLowerCase().includes(q);
          const mCode = (p.productCode || '').toLowerCase().includes(q);
          const mComp = (p.companyName || '').toLowerCase().includes(q);
          return mName || mWh || mCode || mComp;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'discount') return b.discount - a.discount;
        if (sortBy === 'price') return a.netPrice - b.netPrice;
        if (sortBy === 'stock') return b.quantity - a.quantity;
        return 0;
      });
  }, [allWhProducts, activeWarehouseIds, currentWarehouse.id, selectedSellerWh, search, sortBy]);

  // Current warehouse's own uploaded / catalog items
  const myWarehouseProducts = useMemo(() => {
    return allWhProducts
      .filter(p => p.warehouseId === currentWarehouse.id)
      .filter(p => {
        if (!mySheetSearch.trim()) return true;
        const q = mySheetSearch.toLowerCase().trim();
        return (
          (p.name || '').toLowerCase().includes(q) ||
          (p.productCode || '').toLowerCase().includes(q) ||
          (p.companyName || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => new Date(b.lastUpdatedAt).getTime() - new Date(a.lastUpdatedAt).getTime());
  }, [allWhProducts, currentWarehouse.id, mySheetSearch]);

  // Outgoing & incoming Warehouse-to-Warehouse B2B orders
  const outgoingB2BOrders = useMemo(() => {
    return allOrders
      .filter(o => o.buyerPharmacyId === currentWarehouse.id && o.sourceType === 'warehouse')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [allOrders, currentWarehouse.id]);

  const incomingB2BOrders = useMemo(() => {
    return allOrders
      .filter(
        o =>
          o.warehouseId === currentWarehouse.id &&
          o.sourceType === 'warehouse' &&
          warehouses.some(w => w.id === o.buyerPharmacyId && w.id !== currentWarehouse.id)
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [allOrders, currentWarehouse.id, warehouses]);

  const handleOpenOrderModal = (product: WarehouseProduct) => {
    setSelectedB2BProduct(product);
    setOrderQty(Math.min(product.quantity, Math.max(product.minOrder || 1, 5)));
  };

  const handleConfirmB2BOrder = () => {
    if (!selectedB2BProduct) return;
    const minReq = selectedB2BProduct.minOrder || 1;
    if (orderQty < minReq) {
      showToast(`الحد الأدنى لطلب هذا الصنف بالجملة هو ${minReq} ${selectedB2BProduct.unit || 'علبة'}`, 'error');
      return;
    }
    if (orderQty <= 0 || orderQty > selectedB2BProduct.quantity) {
      showToast('الكمية المطلوبة غير متوفرة بالمخزن البائع', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = store.createWarehouseB2BOrder({
        buyerWarehouseId: currentWarehouse.id,
        sellerWarehouseId: selectedB2BProduct.warehouseId,
        product: selectedB2BProduct,
        quantity: orderQty,
        notes: orderNotes,
      });

      if (res.success && res.order) {
        showToast(`تم إرسال أمر توريد جملة الجملة بنجاح إلى ${selectedB2BProduct.warehouseName}!`);
        if (onOrderCreated) onOrderCreated(res.order);
        setSelectedB2BProduct(null);
        setInnerTab('b2b-orders');
        setOrdersDirection('outgoing');
      } else {
        showToast(res.error || 'فشل إتمام العملية', 'error');
      }
    } catch (err: any) {
      showToast(err?.message || 'حدث خطأ أثناء إتمام أمر التوريد', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenExcelModal = () => {
    setExcelParseError(null);
    setIsExcelModalOpen(true);
  };

  const handleExcelFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFileName(file.name);
    setExcelParseError(null);
    try {
      const parsed = await parseWarehouseExcelFile(file);
      if (parsed.length === 0) {
        setParsedExcelItems([]);
        setExcelParseError('لم يتم العثور على صفوف أصناف صالحة داخل الملف. تأكد من وجود عمود "اسم الصنف" والسعر.');
      } else {
        setParsedExcelItems(parsed);
      }
    } catch (err: any) {
      setParsedExcelItems([]);
      setExcelParseError(err?.message || 'تعذر قراءة ملف الإكسل، تأكد أن الملف بصيغة .xlsx أو .xls أو .csv سليمة');
    }
  };

  const handleExcelPasteChange = (text: string) => {
    setExcelInputText(text);
    setSelectedFileName('');
    setExcelParseError(null);
    if (!text.trim()) {
      setParsedExcelItems([]);
      return;
    }
    const parsed = parseWarehouseExcelText(text);
    if (parsed.length === 0) {
      setExcelParseError('لم يتم التعرف على بيانات صالحة. استخدم الفاصلة أو النسخ المباشر من Excel.');
    }
    setParsedExcelItems(parsed);
  };

  const handleBatchExcelUpload = () => {
    if (parsedExcelItems.length === 0) {
      setExcelParseError('يرجى رفع ملف إكسل أو لصق الأصناف أولاً قبل الاعتماد');
      return;
    }
    setIsUploadingBatch(true);
    try {
      const res = store.uploadWarehouseInventoryBatch(currentWarehouse.id, parsedExcelItems);
      showToast(
        `تم نشر شيت إكسل مخزنك بنجاح! (${res.added} صنف جديد، ${res.updated} صنف محدث)`
      );
      setIsExcelModalOpen(false);
      setExcelInputText('');
      setSelectedFileName('');
      setParsedExcelItems([]);
      setInnerTab('my-sheet');
    } catch (err: any) {
      showToast(err?.message || 'فشل معالجة شيت الإكسل', 'error');
    } finally {
      setIsUploadingBatch(false);
    }
  };

  const handleDeleteOwnProduct = (prod: WarehouseProduct) => {
    const ok = store.deleteWarehouseProduct(prod.id);
    if (ok) {
      showToast(`تم حذف "${prod.name}" من عروض الجملة`);
    }
  };

  const handleQuickAdjustStock = (prod: WarehouseProduct, delta: number) => {
    const nextQty = Math.max(0, prod.quantity + delta);
    const ok = store.updateWarehouseProduct(prod.id, { quantity: nextQty });
    if (ok) {
      showToast(`تم تحديث كمية "${prod.name}" إلى ${nextQty}`);
    }
  };

  const handleUpdateB2BOrderStatus = (orderId: string, newStatus: OrderStatus) => {
    const ok = store.updateOrderStatus(orderId, newStatus);
    if (ok) {
      showToast(`تم تحديث حالة أمر التوريد #${orderId}`);
    } else {
      showToast('تعذر تحديث حالة الطلب', 'error');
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

      {/* Hero Banner with Excel Daily Sheet CTA */}
      <div className="bg-gradient-to-r from-sky-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-4 sm:p-6 shadow-md relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/20 text-sky-300 border border-sky-500/30 text-[11px] font-bold mb-2">
              <Truck className="w-3.5 h-3.5 text-sky-400" />
              <span>سوق من مخزن لمخزن — جملة الجملة B2B</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black">
              تبادل وشراء الجملة بين المخازن بشيت إكسل
            </h1>
            <p className="text-xs sm:text-sm text-sky-100/80 mt-1 max-w-xl">
              ارفع لستة أصناف مخزنك عبر ملف Excel لتظهر فوراً لباقي المخازن، أو تصفح عروض المخازن الأخرى واشترِ كميات جملة الجملة.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleOpenExcelModal}
              className="btn-3d-rose px-4 py-2.5 rounded-2xl text-white text-xs font-black flex items-center gap-2 cursor-pointer shadow-md"
            >
              <FileSpreadsheet className="w-4 h-4 text-white" />
              <span>رفع شيت إكسل لمخزنك</span>
            </button>

            {onGoToPortal && (
              <button
                type="button"
                onClick={onGoToPortal}
                className="px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
              >
                <Store className="w-3.5 h-3.5" />
                <span>لوحة المخزن</span>
              </button>
            )}

            {onGoToHome && (
              <button
                type="button"
                onClick={onGoToHome}
                className="px-3.5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
              >
                <span>الرئيسية</span>
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="grid grid-cols-3 gap-2 bg-white/90 p-1.5 rounded-2xl border border-slate-200 shadow-2xs">
        <button
          type="button"
          onClick={() => setInnerTab('buy')}
          className={`py-2.5 px-2 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            innerTab === 'buy'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Truck className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">شراء جملة ({filteredProducts.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setInnerTab('my-sheet')}
          className={`py-2.5 px-2 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            innerTab === 'my-sheet'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">شيت مخزنك ({myWarehouseProducts.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setInnerTab('b2b-orders')}
          className={`py-2.5 px-2 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            innerTab === 'b2b-orders'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <ClipboardList className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">طلبات الجملة ({outgoingB2BOrders.length + incomingB2BOrders.length})</span>
        </button>
      </div>

      {/* TAB 1: BUY WHOLESALE FROM OTHER WAREHOUSES */}
      {innerTab === 'buy' && (
        <>
          <div className="card-3d p-3.5 space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="ابحث باسم الدواء، الكود، الشركة المصنعة، أو المخزن العارض..."
                className="w-full bg-slate-50/90 border border-slate-200 rounded-xl pr-9.5 pl-3 py-2 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-100 transition-all"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={selectedSellerWh}
                onChange={e => setSelectedSellerWh(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer focus:bg-white focus:outline-none focus:border-sky-600"
              >
                <option value="all">كل المخازن العارضة</option>
                {warehouses
                  .filter(w => w.id !== currentWarehouse.id && w.status === 'active')
                  .map(w => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({w.governorate})
                    </option>
                  ))}
              </select>

              <select
                value={sortBy}
                onChange={e => setSortBy(e.target.value as any)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 cursor-pointer focus:bg-white focus:outline-none focus:border-sky-600"
              >
                <option value="discount">الأعلى خصم جملة الجملة</option>
                <option value="price">الأقل سعراً</option>
                <option value="stock">الأكثر كمية متوفرة</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between px-1 text-xs">
            <span className="font-bold text-slate-700">
              أصناف جملة الجملة المتاحة من المخازن الأخرى: <span className="font-mono font-black text-sky-700">({filteredProducts.length})</span>
            </span>
            <span className="text-[11px] text-slate-500 font-medium">
              شحن تجاري مباشر من المخزن البائع
            </span>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 text-center border border-slate-200 text-slate-500 space-y-3">
              <Package className="w-10 h-10 mx-auto text-slate-300" />
              <h3 className="text-sm font-bold text-slate-800">لا توجد عروض جملة مطابقة للبحث حالياً</h3>
              <p className="text-xs text-slate-400">يمكنك رفع شيت إكسل مخزنك الآن لعرض أصنافك للمخازن الأخرى</p>
              <button
                type="button"
                onClick={handleOpenExcelModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>رفع شيت إكسل الآن</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredProducts.map(product => (
                <div
                  key={product.id}
                  className="bg-white rounded-3xl p-4 border border-slate-200 shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1 truncate max-w-[170px]">
                        <Building2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                        <span className="truncate">{product.warehouseName}</span>
                      </span>

                      <span className="text-[11px] font-black px-2 py-0.5 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 font-mono shrink-0">
                        خصم {product.discount}% جملة
                      </span>
                    </div>

                    <h3 className="text-sm font-black text-slate-900 leading-snug mb-0.5">
                      {product.name}
                    </h3>
                    <div className="text-[11px] text-slate-500 font-medium mb-3">
                      {product.companyName} • كود: <span className="font-mono font-bold text-slate-600">{product.productCode}</span>
                    </div>

                    <div className="bg-slate-50 rounded-2xl p-2.5 border border-slate-100 flex items-center justify-between">
                      <div>
                        <div className="text-[10px] text-slate-400 font-bold">سعر جملة الجملة الصافي</div>
                        <div className="text-base font-black text-sky-800 font-mono">
                          {product.netPrice} ج.م
                        </div>
                      </div>
                      <div className="text-left">
                        <div className="text-[10px] text-slate-400 font-bold">السعر الرسمي</div>
                        <div className="text-xs text-slate-400 line-through font-mono">
                          {product.sellingPrice} ج.م
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] font-bold mt-2.5 text-slate-600 gap-1 flex-wrap">
                      <span>المتاح: <strong className="font-mono text-slate-900">{product.quantity} {product.unit || 'علبة'}</strong></span>
                      {product.minOrder && product.minOrder > 1 && (
                        <span className="text-[10px] text-slate-500">أقل طلب: {product.minOrder}</span>
                      )}
                      {product.bonus && (
                        <span className="px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-mono text-[10px]">
                          بونص {product.bonus}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleOpenOrderModal(product)}
                      className="w-full py-2.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer shadow-xs transition-all"
                    >
                      <Truck className="w-4 h-4 text-sky-200" />
                      <span>طلب كمية جملة الجملة</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* TAB 2: OWN WAREHOUSE EXCEL SHEET & LISTINGS */}
      {innerTab === 'my-sheet' && (
        <div className="space-y-4">
          <div className="bg-white rounded-3xl p-4 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-900">
                أصناف الجملة المعروضة من {currentWarehouse.name}
              </h2>
              <p className="text-xs text-slate-500">
                أي صنف ترفعه عبر شيت الإكسل يظهر مباشرة للمخازن الأخرى للشراء بالجملة.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => downloadWarehouseExcelTemplate(currentWarehouse.name)}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تحميل نموذج إكسل</span>
              </button>
              <button
                type="button"
                onClick={handleOpenExcelModal}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>استيراد / تحديث شيت إكسل</span>
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={mySheetSearch}
              onChange={e => setMySheetSearch(e.target.value)}
              placeholder="ابحث داخل أصناف شيت مخزنك..."
              className="w-full bg-white border border-slate-200 rounded-xl pr-9.5 pl-3 py-2.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-600"
            />
          </div>

          {myWarehouseProducts.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 text-center border border-slate-200 space-y-3">
              <FileSpreadsheet className="w-10 h-10 text-indigo-300 mx-auto" />
              <div className="text-sm font-black text-slate-800">لم ترفع أصناف جملة لهذا المخزن بعد</div>
              <p className="text-xs text-slate-500">قم بتحميل نموذج الإكسل أو رفع ملفك الحالي لإظهار بضاعتك لباقي المخازن.</p>
              <button
                type="button"
                onClick={handleOpenExcelModal}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-black cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>رفع شيت إكسل الآن</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {myWarehouseProducts.map(prod => (
                <div
                  key={prod.id}
                  className="bg-white rounded-3xl p-4 border border-slate-200 shadow-xs flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className={`text-[10.5px] font-black px-2 py-0.5 rounded-lg border ${
                        prod.quantity > 0 && prod.status === 'available'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}>
                        {prod.quantity > 0 && prod.status === 'available' ? 'متاح للجملة' : 'نفدت الكمية'}
                      </span>
                      <span className="text-[11px] font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-lg">
                        خصم {prod.discount}%
                      </span>
                    </div>

                    <h3 className="text-sm font-black text-slate-900">{prod.name}</h3>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {prod.companyName} • كود: <span className="font-mono font-bold">{prod.productCode}</span>
                    </div>

                    <div className="mt-2.5 bg-slate-50 rounded-2xl p-2.5 flex items-center justify-between text-xs">
                      <div>
                        <div className="text-[10px] text-slate-400">صافي الجملة</div>
                        <div className="font-mono font-black text-indigo-800 text-sm">{prod.netPrice} ج.م</div>
                      </div>
                      <div className="text-left">
                        <div className="text-[10px] text-slate-400">سعر الجمهور</div>
                        <div className="font-mono text-slate-500 line-through">{prod.sellingPrice} ج.م</div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleQuickAdjustStock(prod, -10)}
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black cursor-pointer"
                        title="نقص 10"
                      >
                        -10
                      </button>
                      <span className="text-xs font-mono font-black text-slate-900 px-1">
                        {prod.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleQuickAdjustStock(prod, 10)}
                        className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black cursor-pointer"
                        title="زيادة 10"
                      >
                        +10
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteOwnProduct(prod)}
                      className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                      title="حذف الصنف"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: OUTGOING & INCOMING B2B ORDERS */}
      {innerTab === 'b2b-orders' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200">
            <button
              type="button"
              onClick={() => setOrdersDirection('outgoing')}
              className={`flex-1 py-2 rounded-xl text-xs font-black cursor-pointer transition-all ${
                ordersDirection === 'outgoing'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              مشتريات الجملة من المخازن الأخرى ({outgoingB2BOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setOrdersDirection('incoming')}
              className={`flex-1 py-2 rounded-xl text-xs font-black cursor-pointer transition-all ${
                ordersDirection === 'incoming'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              طلبات جملة واردة لمخزنك ({incomingB2BOrders.length})
            </button>
          </div>

          {(() => {
            const list = ordersDirection === 'outgoing' ? outgoingB2BOrders : incomingB2BOrders;
            if (list.length === 0) {
              return (
                <div className="bg-white rounded-3xl p-8 text-center border border-slate-200 text-slate-500 text-xs space-y-2">
                  <ClipboardList className="w-9 h-9 text-slate-300 mx-auto" />
                  <div className="font-bold text-slate-700">
                    {ordersDirection === 'outgoing'
                      ? 'لا توجد مشتريات جملة صادرة من مخزنك حتى الآن'
                      : 'لا توجد طلبات جملة واردة من مخازن أخرى حتى الآن'}
                  </div>
                </div>
              );
            }

            return (
              <div className="space-y-3">
                {list.map(order => {
                  const statusMeta = B2B_STATUS_META[order.status] || {
                    label: order.status,
                    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
                  };
                  const counterpartyName =
                    ordersDirection === 'outgoing'
                      ? order.warehouseName || order.sellerPharmacyName
                      : order.buyerPharmacyName;
                  const counterpartyPhone =
                    ordersDirection === 'outgoing' ? order.sellerPhone : order.buyerPhone;
                  const counterpartyAddr =
                    ordersDirection === 'outgoing'
                      ? `${order.sellerGovernorate || ''} - ${order.sellerArea || ''}`
                      : `${order.buyerGovernorate || ''} - ${order.buyerArea || ''}`;

                  return (
                    <div
                      key={order.orderId}
                      className="bg-white rounded-3xl p-4 border border-slate-200 shadow-xs space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-black text-xs text-slate-900">#{order.orderId}</span>
                            <span className={`text-[10.5px] font-black px-2 py-0.5 rounded-lg border ${statusMeta.badgeClass}`}>
                              {statusMeta.label}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {new Date(order.createdAt).toLocaleString('ar-EG')}
                          </div>
                        </div>

                        <div className="text-left">
                          <div className="text-[10px] text-slate-400 font-bold">إجمالي الجملة</div>
                          <div className="font-mono font-black text-sm text-sky-700">{order.netTotal} ج.م</div>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700">
                        <div className="flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                          <span>
                            {ordersDirection === 'outgoing' ? 'المخزن البائع:' : 'المخزن المشتري:'}{' '}
                            <strong>{counterpartyName}</strong>
                          </span>
                        </div>
                        {counterpartyPhone && (
                          <div className="flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span className="font-mono font-bold" dir="ltr">{counterpartyPhone}</span>
                          </div>
                        )}
                        <div className="flex items-center gap-1.5 sm:col-span-2 text-slate-500">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{counterpartyAddr}</span>
                        </div>
                      </div>

                      <div className="bg-slate-50 rounded-2xl p-2.5 space-y-1 text-xs">
                        {order.items.map((it, idx) => (
                          <div key={idx} className="flex items-center justify-between">
                            <span className="font-bold text-slate-800">
                              {it.name} × <span className="font-mono">{it.quantity}</span>
                            </span>
                            <span className="font-mono font-bold text-slate-700">{it.totalPrice} ج.م</span>
                          </div>
                        ))}
                      </div>

                      {/* Order Actions */}
                      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                        {ordersDirection === 'outgoing' && order.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateB2BOrderStatus(order.orderId, 'cancelled')}
                            className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                          >
                            إلغاء الطلب
                          </button>
                        )}
                        {ordersDirection === 'incoming' && order.status === 'pending' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleUpdateB2BOrderStatus(order.orderId, 'rejected')}
                              className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer"
                            >
                              رفض وإرجاع الرصيد
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUpdateB2BOrderStatus(order.orderId, 'confirmed')}
                              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                            >
                              تأكيد أمر التوريد
                            </button>
                          </>
                        )}
                        {ordersDirection === 'incoming' && order.status === 'confirmed' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateB2BOrderStatus(order.orderId, 'shipping')}
                            className="px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black cursor-pointer"
                          >
                            بدء الشحن
                          </button>
                        )}
                        {ordersDirection === 'incoming' && order.status === 'shipping' && (
                          <button
                            type="button"
                            onClick={() => handleUpdateB2BOrderStatus(order.orderId, 'delivered')}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer"
                          >
                            تم التسليم
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}

      {/* B2B Order Modal */}
      {selectedB2BProduct && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-lg w-full p-4 sm:p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-150 space-y-4">

            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-700 border border-sky-200 flex items-center justify-center">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">
                    أمر توريد تجاري B2B (جملة الجملة)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    طلب شراء كميات تجارية بين المخازن
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedB2BProduct(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200/80 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-black text-slate-900 text-sm">{selectedB2BProduct.name}</span>
                <span className="font-mono font-bold text-sky-700">{selectedB2BProduct.netPrice} ج.م / {selectedB2BProduct.unit || 'علبة'}</span>
              </div>
              <div className="text-slate-600 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-sky-600" />
                <span>المخزن البائع: <strong>{selectedB2BProduct.warehouseName}</strong></span>
              </div>
              {selectedB2BProduct.bonus && (
                <div className="text-amber-800 font-bold">بونص الجملة: {selectedB2BProduct.bonus}</div>
              )}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-700">
                الكمية المطلوبة بالجملة (المتاح: {selectedB2BProduct.quantity} • الحد الأدنى: {selectedB2BProduct.minOrder || 1}):
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min={selectedB2BProduct.minOrder || 1}
                  max={selectedB2BProduct.quantity}
                  value={orderQty}
                  onChange={e =>
                    setOrderQty(
                      Math.max(1, Math.min(selectedB2BProduct.quantity, Number(e.target.value) || 1))
                    )
                  }
                  className="w-28 bg-white border border-slate-300 rounded-xl px-3 py-2 text-center text-sm font-mono font-bold text-slate-900 focus:outline-none focus:border-sky-600"
                />
                <div className="text-xs font-bold text-slate-500">
                  إجمالي قيمة أمر التوريد:{' '}
                  <span className="text-sky-700 font-mono font-black text-sm">
                    {(selectedB2BProduct.netPrice * orderQty).toFixed(2)} ج.م
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-600">ملاحظات الشحن والتسليم لمخزنك:</label>
              <input
                type="text"
                value={orderNotes}
                onChange={e => setOrderNotes(e.target.value)}
                placeholder="مثال: شحن مبرد والتفريغ بمستودع أكتوبر"
                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-600"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedB2BProduct(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmB2BOrder}
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-black transition-all flex items-center gap-2 cursor-pointer shadow-md disabled:opacity-50"
              >
                <Truck className="w-4 h-4" />
                <span>{isSubmitting ? 'جاري الإصدار...' : 'إصدار أمر التوريد التجاري'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Real Excel Sheet Upload & Paste Modal */}
      {isExcelModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-4 sm:p-6 shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">

            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center justify-center">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">
                    رفع شيت إكسل اليوم لأسعار جملة الجملة
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    مستودع: {currentWarehouse.name}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsExcelModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto py-4 space-y-4 flex-1">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-indigo-50/70 border border-indigo-100 rounded-2xl p-3">
                <p className="text-xs text-slate-700 leading-relaxed">
                  ارفع ملف Excel (<strong>.xlsx / .xls / .csv</strong>) أو انسخ الصفوف مباشرة. الأعمدة المدعومة: اسم الصنف، سعر الجمهور، نسبة الخصم %، الكمية، الشركة، الكود، البونص، الحد الأدنى.
                </p>
                <button
                  type="button"
                  onClick={() => downloadWarehouseExcelTemplate(currentWarehouse.name)}
                  className="shrink-0 px-3 py-2 rounded-xl bg-white border border-indigo-200 hover:bg-indigo-100 text-indigo-800 text-xs font-black flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تحميل نموذج (.xlsx)</span>
                </button>
              </div>

              {/* File Drop / Picker Box */}
              <div className="bg-slate-50 border-2 border-dashed border-indigo-300 rounded-2xl p-4 text-center space-y-2">
                <Upload className="w-7 h-7 text-indigo-600 mx-auto" />
                <div className="text-xs font-bold text-slate-800">
                  اختر شيت إكسل من جهازك (.xlsx / .xls / .csv)
                </div>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv,.txt,.tsv"
                  onChange={handleExcelFileChange}
                  className="text-xs text-slate-500 file:ml-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:bg-indigo-600 file:text-white file:font-bold cursor-pointer"
                />
                {selectedFileName && (
                  <div className="text-[11px] font-bold text-emerald-700">
                    تم اختيار الملف: {selectedFileName}
                  </div>
                )}
              </div>

              {/* Paste Rows Area */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">أو الصق صفوف الإكسل مباشرة هنا:</label>
                <textarea
                  rows={4}
                  value={excelInputText}
                  onChange={e => handleExcelPasteChange(e.target.value)}
                  placeholder={`اسم الصنف, سعر الجمهور, الخصم, الكمية, الشركة, الكود, البونص\nكونكور 5 مجم, 60.5, 28, 200, ميرك, CNC-5, 10+1\nأوجمنتين 1 جم, 135, 26, 150, GSK, AUG-1G, 20+2`}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono text-slate-800 focus:outline-none focus:border-indigo-600 bg-slate-50/50"
                />
              </div>

              {excelParseError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{excelParseError}</span>
                </div>
              )}

              {/* Preview Table */}
              {parsedExcelItems.length > 0 && (
                <div className="border border-slate-200 rounded-2xl overflow-hidden">
                  <div className="p-2.5 bg-slate-100 text-xs font-black text-slate-800 flex items-center justify-between">
                    <span>معاينة الأصناف قبل النشر ({parsedExcelItems.length} صنف)</span>
                    <span className="text-emerald-700 text-[11px]">جاهز للعرض بالمخازن</span>
                  </div>
                  <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 text-xs">
                    {parsedExcelItems.slice(0, 25).map((item, idx) => {
                      const net = Math.round(item.sellingPrice * (1 - item.discount / 100) * 100) / 100;
                      return (
                        <div key={idx} className="p-2.5 flex flex-wrap items-center justify-between gap-2 text-slate-800">
                          <div>
                            <div className="font-bold">{item.name}</div>
                            <div className="text-[10.5px] text-slate-500">
                              {item.companyName}
                              {item.bonus ? ` • بونص ${item.bonus}` : ''}
                              {item.minOrder && item.minOrder > 1 ? ` • حد أدنى ${item.minOrder}` : ''}
                            </div>
                          </div>
                          <div className="font-mono text-[11px] text-slate-700">
                            سعر: {item.sellingPrice} | خصم: {item.discount}% | صافي: <strong className="text-indigo-700">{net}</strong> | كمية: <strong>{item.quantity}</strong>
                          </div>
                        </div>
                      );
                    })}
                    {parsedExcelItems.length > 25 && (
                      <div className="p-2 text-center text-slate-400 text-[11px]">
                        ... و {parsedExcelItems.length - 25} أصناف أخرى
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 shrink-0">
              <button
                type="button"
                onClick={() => setIsExcelModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleBatchExcelUpload}
                disabled={isUploadingBatch || parsedExcelItems.length === 0}
                className="btn-3d-rose px-5 py-2.5 rounded-xl text-white text-xs font-black flex items-center gap-2 cursor-pointer shadow-md disabled:opacity-50"
              >
                <Upload className="w-4 h-4" />
                <span>
                  {isUploadingBatch
                    ? 'جاري المعالجة والنشر...'
                    : `نشر (${parsedExcelItems.length}) صنف في سوق المخازن`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
