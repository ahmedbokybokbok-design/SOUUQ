import React, { useState, useMemo, useEffect } from 'react';
import { 
  Building2, 
  Activity, 
  RefreshCw, 
  Package, 
  FileText, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  Truck, 
  Search, 
  Printer, 
  Server, 
  LogOut, 
  X, 
  Phone, 
  MapPin, 
  Receipt, 
  Plus, 
  FileSpreadsheet, 
  Trash2, 
  Upload,
  Check,
  ShieldCheck,
  Copy,
  KeyRound,
  Edit2,
  Lock,
  ChevronDown,
  Sparkles,
  Download
} from 'lucide-react';
import { Warehouse, Order, WarehouseProduct, OrderStatus } from '../types';
import { orgaGateway } from '../services/orgaIntegration/orgaGatewayService';
import { store } from '../services/marketplaceStore';
import { WarehouseFormModal } from './WarehouseFormModal';
import {
  ParsedWarehouseExcelItem,
  parseWarehouseExcelFile,
  parseWarehouseExcelText,
  downloadWarehouseExcelTemplate,
} from '../utils/excelWarehouseParser';

interface WarehouseDashboardProps {
  warehouse: Warehouse;
  orders: Order[];
  warehouseProducts: WarehouseProduct[];
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => boolean;
  onRetryOrgaIntegration?: (orderId: string) => Promise<{ success: boolean; message: string }>;
  onSyncWarehouse: (warehouseId: string) => Promise<void>;
  onLogout?: () => void;
  allWarehouses?: Warehouse[];
  onSelectWarehouse?: (warehouseId: string) => void;
  isAdmin?: boolean;
  onAddWarehouse?: (data: any) => { success: boolean; error?: string };
  onUpdateWarehouse?: (id: string, updates: any) => boolean;
  onDeleteWarehouse?: (id: string) => boolean;
  onGoToB2B?: () => void;
}

export const WarehouseDashboard: React.FC<WarehouseDashboardProps> = ({
  warehouse,
  orders,
  warehouseProducts,
  onUpdateOrderStatus,
  onRetryOrgaIntegration,
  onSyncWarehouse,
  onLogout,
  allWarehouses,
  onSelectWarehouse,
  isAdmin = false,
  onAddWarehouse,
  onUpdateWarehouse,
  onDeleteWarehouse,
  onGoToB2B,
}) => {
  const [activeTab, setActiveTab] = useState<'invoices' | 'inventory' | 'bridge'>('invoices');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<'all' | 'pending' | 'shipping' | 'completed' | 'manual'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [inventorySearch, setInventorySearch] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Multi-warehouse Vault States for Admin
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAddWarehouseModal, setShowAddWarehouseModal] = useState(false);
  const [editingWarehouse, setEditingWarehouse] = useState<Warehouse | null>(null);
  const [confirmDeleteWhId, setConfirmDeleteWhId] = useState<string | null>(null);
  const [vaultSearchQuery, setVaultSearchQuery] = useState('');
  const [isVaultDropdownOpen, setIsVaultDropdownOpen] = useState(false);
  const [vaultSelectedWhId, setVaultSelectedWhId] = useState<string>(warehouse?.id || '');

  useEffect(() => {
    if (warehouse?.id) {
      setVaultSelectedWhId(warehouse.id);
    }
  }, [warehouse?.id]);

  const warehousesList = allWarehouses && allWarehouses.length > 0 ? allWarehouses : store.getWarehouses();

  const filteredVaultWarehouses = useMemo(() => {
    if (!vaultSearchQuery.trim()) return warehousesList;
    const q = vaultSearchQuery.trim().toLowerCase();
    return warehousesList.filter(w =>
      w.name.toLowerCase().includes(q) ||
      (w.governorate && w.governorate.toLowerCase().includes(q)) ||
      w.phone.includes(q)
    );
  }, [warehousesList, vaultSearchQuery]);

  const selectedVaultWh = warehousesList.find(w => w.id === vaultSelectedWhId) || warehouse;

  const copyToClipboard = (text: string, id: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
      setToastMessage({ text: `تم نسخ (${text}) إلى الحافظة بنجاح`, type: 'success' });
    }
  };
  
  // Modals
  const [selectedInvoiceOrder, setSelectedInvoiceOrder] = useState<Order | null>(null);
  const [isManualInvoiceModalOpen, setIsManualInvoiceModalOpen] = useState(false);
  const [isManualProductModalOpen, setIsManualProductModalOpen] = useState(false);
  const [isExcelBatchModalOpen, setIsExcelBatchModalOpen] = useState(false);

  const whId = warehouse?.id || 'wh-default';
  const connection = orgaGateway.getConnection(whId);
  const syncLogs = orgaGateway.getSyncLogs().filter(l => l.warehouseId === whId);

  // Warehouse specific orders
  const warehouseOrders = useMemo(() => {
    return orders.filter(o => o.warehouseId === whId || o.sellerPharmacyId === whId);
  }, [orders, whId]);

  // Status summaries
  const pendingCount = warehouseOrders.filter(o => o.status === 'pending').length;
  const shippingCount = warehouseOrders.filter(o => o.status === 'shipping' || o.status === 'processing').length;
  const completedCount = warehouseOrders.filter(o => o.status === 'completed' || o.status === 'delivered').length;
  const manualInvoicesCount = warehouseOrders.filter(o => o.orderId.includes('MAN')).length;
  const totalSalesRevenue = warehouseOrders.reduce((acc, curr) => acc + (curr.netTotal || curr.total || 0), 0);

  // Filtered orders for invoices list
  const filteredOrders = useMemo(() => {
    return warehouseOrders.filter(order => {
      // Status filter
      if (invoiceStatusFilter === 'pending' && order.status !== 'pending') return false;
      if (invoiceStatusFilter === 'shipping' && order.status !== 'shipping' && order.status !== 'processing') return false;
      if (invoiceStatusFilter === 'completed' && order.status !== 'completed' && order.status !== 'delivered') return false;
      if (invoiceStatusFilter === 'manual' && !order.orderId.includes('MAN')) return false;

      // Text search
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchesId = order.orderId.toLowerCase().includes(q);
        const matchesInvoice = (order.invoiceNumber || '').toLowerCase().includes(q);
        const matchesBuyer = order.buyerPharmacyName.toLowerCase().includes(q);
        const matchesPhone = order.buyerPhone.includes(q);
        const matchesItems = order.items.some(it => it.name.toLowerCase().includes(q));
        if (!matchesId && !matchesInvoice && !matchesBuyer && !matchesPhone && !matchesItems) {
          return false;
        }
      }

      return true;
    });
  }, [warehouseOrders, invoiceStatusFilter, searchQuery]);

  // Filtered inventory
  const filteredInventory = useMemo(() => {
    if (!inventorySearch.trim()) return warehouseProducts;
    const q = inventorySearch.trim().toLowerCase();
    return warehouseProducts.filter(p => 
      p.name.toLowerCase().includes(q) || 
      p.productCode.toLowerCase().includes(q) || 
      p.companyName.toLowerCase().includes(q)
    );
  }, [warehouseProducts, inventorySearch]);

  const handleSyncClick = async () => {
    setIsSyncing(true);
    try {
      await onSyncWarehouse(warehouse.id);
      setToastMessage({ text: 'تمت مزامنة الفواتير والأسعار والأرصدة مع تطبيق البريدج بنجاح 🟢', type: 'success' });
    } catch (err: any) {
      setToastMessage({ text: err?.message || 'تعذر الاتصال بسيرفر البريدج المحلي', type: 'error' });
    } finally {
      setIsSyncing(false);
      setTimeout(() => setToastMessage(null), 3500);
    }
  };

  const getOrderStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            جديد بانتظار التجهيز
          </span>
        );
      case 'processing':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
            جاري تحضير الشحنة
          </span>
        );
      case 'shipping':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200">
            <Truck className="w-3.5 h-3.5 text-indigo-600" />
            خرج مع المندوب للتسليم
          </span>
        );
      case 'completed':
      case 'delivered':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            تم التسليم وتحصيل النقدية
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-5 pb-12" dir="rtl">
      
      {/* Toast Alert */}
      {toastMessage && (
        <div className={`p-4 rounded-2xl text-xs font-bold flex items-center justify-between shadow-lg animate-in slide-in-from-top duration-200 ${
          toastMessage.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
        }`}>
          <div className="flex items-center gap-2">
            {toastMessage.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
            <span>{toastMessage.text}</span>
          </div>
          <button type="button" onClick={() => setToastMessage(null)} className="text-white/80 hover:text-white">
            ✕
          </button>
        </div>
      )}

      {/* 🛡️ خزانة كلمات المرور والتحكم بالمخازن (قائمة منسدلة مدمجة مع بحث وتفاصيل شاملة) */}
      {isAdmin && (
        <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-4 sm:p-5 shadow-xl border border-indigo-500/30 space-y-3.5">
          {/* Header Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-indigo-800/60">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300 shadow-inner shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-black text-amber-300">
                    خزينة كلمات المرور وإدارة المخازن
                  </h2>
                  <span className="text-[10px] bg-amber-500/30 text-amber-200 border border-amber-400/30 px-2 py-0.5 rounded-md font-bold">
                    خاص بالإدارة
                  </span>
                </div>
                <p className="text-xs text-indigo-200/80 mt-0.5">
                  اختر أي مخزن من القائمة لعرض كلمة المرور، هاتف الدخول، وكافة تفاصيله وإدارته.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAddWarehouseModal(true)}
              className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-black text-xs flex items-center gap-1.5 transition-all shadow-md cursor-pointer self-start sm:self-auto shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة مخزن جديد وباسورد</span>
            </button>
          </div>

          {/* Searchable Dropdown Selector Button & Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsVaultDropdownOpen(!isVaultDropdownOpen)}
              className="w-full bg-slate-800/90 hover:bg-slate-800 border border-indigo-400/40 hover:border-indigo-400 text-right px-4 py-3 rounded-2xl flex items-center justify-between gap-3 transition-all cursor-pointer shadow-sm group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Building2 className="w-5 h-5 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <span className="text-[10px] text-indigo-300 font-bold block">المخزن المعروض حالياً:</span>
                  <span className="text-sm font-black text-white truncate block">
                    {selectedVaultWh.name}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  selectedVaultWh.status === 'active'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                }`}>
                  {selectedVaultWh.status === 'active' ? 'نشط' : 'موقوف'}
                </span>
                <span className="text-xs text-indigo-200 font-bold bg-white/10 px-2.5 py-1 rounded-xl">
                  تغيير المخزن ({warehousesList.length})
                </span>
                <ChevronDown className={`w-4 h-4 text-indigo-300 transition-transform ${isVaultDropdownOpen ? 'rotate-180' : ''}`} />
              </div>
            </button>

            {/* Dropdown Menu Modal / Popover */}
            {isVaultDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setIsVaultDropdownOpen(false)}
                />
                <div className="absolute top-full right-0 left-0 mt-2 z-40 bg-slate-900 border border-indigo-500/40 rounded-2xl shadow-2xl p-3 space-y-2 animate-in fade-in zoom-in-95 duration-150">
                  {/* Search Input */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-indigo-300 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={vaultSearchQuery}
                      onChange={e => setVaultSearchQuery(e.target.value)}
                      placeholder="ابحث عن مخزن بالاسم أو المحافظة أو الهاتف..."
                      autoFocus
                      className="w-full bg-slate-800 text-white placeholder-slate-400 pr-9 pl-8 py-2.5 rounded-xl border border-indigo-400/30 text-xs focus:outline-none focus:border-indigo-400"
                    />
                    {vaultSearchQuery && (
                      <button
                        type="button"
                        onClick={() => setVaultSearchQuery('')}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* List of Warehouses (Names only + status badge) */}
                  <div className="max-h-60 overflow-y-auto divide-y divide-slate-800 space-y-1">
                    {filteredVaultWarehouses.length === 0 ? (
                      <div className="p-4 text-center text-xs text-slate-400">
                        لا توجد نتائج بحث مطابقة لـ "{vaultSearchQuery}"
                      </div>
                    ) : (
                      filteredVaultWarehouses.map(wh => {
                        const isSelected = wh.id === selectedVaultWh.id;
                        const isCurrentActive = wh.id === warehouse.id;
                        return (
                          <button
                            key={wh.id}
                            type="button"
                            onClick={() => {
                              setVaultSelectedWhId(wh.id);
                              setIsVaultDropdownOpen(false);
                            }}
                            className={`w-full text-right p-2.5 rounded-xl flex items-center justify-between gap-2 transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-indigo-600/50 text-white border border-indigo-400/60 font-black'
                                : 'hover:bg-slate-800 text-slate-200'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <Building2 className={`w-4 h-4 shrink-0 ${isSelected ? 'text-amber-400' : 'text-slate-400'}`} />
                              <span className="text-xs truncate font-bold">{wh.name}</span>
                              {isCurrentActive && (
                                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded border border-emerald-500/30">
                                  مفتوح باللوحة
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-[11px] text-slate-400 font-mono" dir="ltr">{wh.phone}</span>
                              <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                wh.status === 'active' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                              }`}>
                                {wh.status === 'active' ? 'نشط' : 'موقوف'}
                              </span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Selected Warehouse Full Details Card */}
          {selectedVaultWh && (() => {
            const isCurrent = selectedVaultWh.id === warehouse.id;
            const whOrdersCount = orders.filter(o => o.warehouseId === selectedVaultWh.id || o.sellerPharmacyId === selectedVaultWh.id).length;
            const whConn = orgaGateway.getConnection(selectedVaultWh.id);
            const isConn = whConn?.status === 'connected';

            return (
              <div className="bg-slate-800/80 rounded-2xl p-4 sm:p-5 border border-indigo-400/30 space-y-3.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-300 shrink-0">
                      <Building2 className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-black text-white">
                          {selectedVaultWh.name}
                        </h3>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          selectedVaultWh.status === 'active' 
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' 
                            : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                        }`}>
                          {selectedVaultWh.status === 'active' ? 'تشغيل نشط ومفعل' : 'موقوف مؤقتاً'}
                        </span>
                        {isCurrent && (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/30 text-emerald-200 border border-emerald-400/50 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            اللوحة المفتوحة حالياً
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-indigo-200 mt-0.5">
                        المسؤول: <strong className="text-white">{selectedVaultWh.managerName || 'د. مسؤول التوريد'}</strong> • المحافظة: <strong className="text-white">{selectedVaultWh.governorate || 'القاهرة'}</strong>
                      </p>
                    </div>
                  </div>

                  {/* Quick Action Button to Open Dashboard if not already current */}
                  <div className="flex items-center gap-2 flex-wrap">
                    {!isCurrent ? (
                      <button
                        type="button"
                        onClick={() => onSelectWarehouse && onSelectWarehouse(selectedVaultWh.id)}
                        className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
                      >
                        <Server className="w-4 h-4" />
                        <span>فتح لوحة هذا المخزن ومراقبة فواتيره ⚡</span>
                      </button>
                    ) : (
                      <div className="px-3.5 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 font-bold text-xs flex items-center gap-1.5">
                        <Check className="w-4 h-4 text-emerald-400" />
                        <span>لوحة هذا المخزن معروضة بالأسفل</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Details Grid: Credentials + Location & Bridge */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  {/* 1. Encrypted Password Status Box */}
                  <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 space-y-1">
                    <span className="text-[11px] font-bold text-amber-200 flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                      <span>أمان كلمة المرور:</span>
                    </span>
                    <div className="flex items-center justify-between pt-0.5">
                      <span className="font-bold text-amber-300 text-xs">
                        مشفرة ومحمية بالكامل
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingWarehouse(selectedVaultWh)}
                        className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-[10px] font-bold cursor-pointer"
                      >
                        تعيين كلمة جديدة
                      </button>
                    </div>
                  </div>

                  {/* 2. Phone Credentials */}
                  <div className="bg-slate-900/60 border border-white/10 rounded-xl p-3 space-y-1">
                    <span className="text-[11px] font-bold text-indigo-300 flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-indigo-400" />
                      <span>هاتف تسجيل الدخول:</span>
                    </span>
                    <div className="flex items-center justify-between pt-0.5">
                      <span className="font-mono font-bold text-white text-xs tracking-wider" dir="ltr">
                        {selectedVaultWh.phone}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(selectedVaultWh.phone, `phone-${selectedVaultWh.id}`)}
                        className="p-1 hover:bg-white/10 rounded text-slate-300 hover:text-white cursor-pointer"
                        title="نسخ رقم الهاتف"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* 3. Coverage & Min Order */}
                  <div className="bg-slate-900/60 border border-white/10 rounded-xl p-3 space-y-1">
                    <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span>العنوان ونطاق التوزيع:</span>
                    </span>
                    <p className="text-xs text-white truncate font-bold">
                      {selectedVaultWh.address || 'المركز الرئيسي'}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">
                      تغطية: {selectedVaultWh.deliveryCoverage || 'القاهرة الكبرى'} | الحد: {selectedVaultWh.minOrderValue || 500} ج
                    </p>
                  </div>

                  {/* 4. Desktop Bridge Status */}
                  <div className="bg-slate-900/60 border border-white/10 rounded-xl p-3 space-y-1">
                    <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                      <Server className="w-3.5 h-3.5 text-slate-400" />
                      <span>سيرفر البريدج والفواتير:</span>
                    </span>
                    <div className="flex items-center justify-between pt-0.5">
                      <span className={`text-xs font-bold ${isConn ? 'text-emerald-400' : 'text-slate-400'}`}>
                        {isConn ? '🟢 متصل لحظياً' : '⚪ بريدج غير متصل'}
                      </span>
                      <span className="text-[11px] text-indigo-300 font-bold">
                        {whOrdersCount} فاتورة
                      </span>
                    </div>
                  </div>
                </div>

                {/* Controls Bar for this selected warehouse */}
                <div className="flex items-center gap-2 pt-2 border-t border-white/10 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setEditingWarehouse(selectedVaultWh)}
                    className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-slate-300" />
                    <span>تعديل بيانات المخزن والباسورد</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      store.toggleWarehouseStatus(selectedVaultWh.id);
                      setToastMessage({ text: 'تم تحديث حالة تشغيل المستودع', type: 'success' });
                    }}
                    className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{selectedVaultWh.status === 'active' ? 'إيقاف تشغيل المخزن' : 'إعادة تفعيل وتشغيل المخزن'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfirmDeleteWhId(selectedVaultWh.id)}
                    className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف هذا المخزن نهائياً</span>
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Top Header Card */}
      <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-13 h-13 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-md shadow-indigo-100 shrink-0">
            <Building2 className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {warehouse.name}
              </h1>
              {orgaGateway.getMode() === 'mock' ? (
                <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-1">
                  وضع المحاكاة (Orga Simulator)
                </span>
              ) : (
                <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  سيرفر البريدج متصل
                </span>
              )}

              {/* Warehouse Switcher dropdown for Admin */}
              {isAdmin && warehousesList.length > 1 && (
                <div className="flex items-center gap-1.5 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-xl text-xs">
                  <span className="font-bold text-indigo-900 text-[11px]">تبديل اللوحة:</span>
                  <select
                    value={warehouse.id}
                    onChange={e => onSelectWarehouse && onSelectWarehouse(e.target.value)}
                    className="bg-white border border-indigo-300 rounded-lg px-2 py-0.5 text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                  >
                    {warehousesList.map(w => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.governorate})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <p className="text-xs text-slate-500 mt-1 flex items-center gap-2 flex-wrap">
              <span>{warehouse.address}</span>
              <span>•</span>
              <span>المسؤول: <strong className="text-slate-800">{warehouse.managerName || 'مسؤول التوزيع'}</strong></span>
              <span>•</span>
              <span>هاتف: <strong className="font-mono text-slate-800">{warehouse.phone}</strong></span>
              <span>•</span>
              <span>نطاق التوزيع: <strong className="text-slate-800">{warehouse.deliveryCoverage || 'القاهرة الكبرى'}</strong></span>
            </p>

            {/* Encrypted Account Badge */}
            <div className="mt-2.5 flex items-center gap-2 flex-wrap">
              <div className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200/90 rounded-xl px-2.5 py-1 text-xs">
                <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="text-emerald-900 font-bold text-[11px]">حماية الحساب: مشفر ببصمة SHA-256</span>
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setEditingWarehouse(warehouse)}
                  className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-xl px-2.5 py-1 text-xs font-bold cursor-pointer transition-colors"
                >
                  <Edit2 className="w-3 h-3 text-slate-600" />
                  <span>تعديل بيانات هذا المخزن</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 self-end md:self-auto flex-wrap">
          {onGoToB2B && (
            <button
              type="button"
              onClick={onGoToB2B}
              className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black text-xs flex items-center gap-2 transition-all shadow-xs cursor-pointer"
            >
              <Truck className="w-4 h-4" />
              <span>من مخزن لمخزن (إكسل جملة)</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleSyncClick}
            disabled={isSyncing}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center gap-2 transition-all shadow-xs disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'جاري فحص المزامنة...' : 'فحص ومزامنة البريدج'}</span>
          </button>

          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
              title="تسجيل الخروج"
            >
              <LogOut className="w-4 h-4 text-rose-600" />
              <span>خروج</span>
            </button>
          )}
        </div>
      </div>

      {/* Dual Mode Automated & Manual Notice */}
      <div className="bg-gradient-to-l from-indigo-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-4 sm:p-5 shadow-sm border border-indigo-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-300 shrink-0 mt-0.5 sm:mt-0">
            <Server className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black flex items-center gap-2 flex-wrap">
              الربط الرقمي المباشر (Desktop Bridge) والإدخال اليدوي
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-2 py-0.5 rounded-md font-bold">
                أوتوماتيك ويدوي
              </span>
            </h3>
            <p className="text-xs text-indigo-200/90 mt-0.5 leading-relaxed">
              يدعم المستودع سحب الأصعار وتوليد الفواتير تلقائياً عبر البريدج، مع إمكانية إصدار فواتير مانيوال ورفع اللستة يدوياً أو بالإكسل في أي وقت.
            </p>
          </div>
        </div>

        <div className="text-xs text-indigo-300 font-mono bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl shrink-0 self-start sm:self-auto">
          آخر نبض حي: {connection?.lastHeartbeatAt ? new Date(connection.lastHeartbeatAt).toLocaleTimeString('ar-EG') : 'منذ لحظات'}
        </div>
      </div>

      {/* Executive KPI Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* 1. Invoices & Sales */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>إجمالي الفواتير والمبيعات</span>
            <FileText className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900 font-mono">
            {totalSalesRevenue.toLocaleString()} <span className="text-xs font-normal text-slate-500">ج.م</span>
          </div>
          <div className="text-[11px] text-slate-500 flex items-center gap-1 font-bold">
            <span className="text-indigo-600">{warehouseOrders.length}</span> فاتورة معتمدة ({manualInvoicesCount} مانيوال)
          </div>
        </div>

        {/* 2. Desktop Bridge Status */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>حالة البريدج المحلي</span>
            <Activity className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-lg sm:text-xl font-black text-emerald-700 flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>متصل لحظياً</span>
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            زمن الاستجابة: {connection?.pingMs || 18}ms
          </div>
        </div>

        {/* 3. Synced & Manual Products */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>إجمالي أصناف المخزن</span>
            <Package className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900 font-mono">
            {warehouseProducts.length} <span className="text-xs font-normal text-slate-500">صنف مسجل</span>
          </div>
          <div className="text-[11px] text-emerald-600 font-bold">
            محدثة بالبريدج ومانيوال
          </div>
        </div>

        {/* 4. Pending / In Progress Orders */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>طلبات بانتظار الشحن</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-amber-600 font-mono">
            {pendingCount + shippingCount} <span className="text-xs font-normal text-slate-500">طلب</span>
          </div>
          <div className="text-[11px] text-slate-500">
            {pendingCount} جديدة • {shippingCount} مع المندوب
          </div>
        </div>
      </div>

      {/* Tabs Toolbar */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2 text-xs font-black">
        <button
          type="button"
          onClick={() => setActiveTab('invoices')}
          className={`px-4 py-2.5 rounded-xl transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'invoices'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>إدارة الفواتير والطلبات ({warehouseOrders.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('inventory')}
          className={`px-4 py-2.5 rounded-xl transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'inventory'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>أصناف ومخزون المستودع ({warehouseProducts.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('bridge')}
          className={`px-4 py-2.5 rounded-xl transition-all cursor-pointer flex items-center gap-2 ${
            activeTab === 'bridge'
              ? 'bg-indigo-600 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>مراقبة فحص البريدج</span>
        </button>
      </div>

      {/* TAB 1: INVOICES & ORDERS FEED (Automated + Manual) */}
      {activeTab === 'invoices' && (
        <div className="space-y-4">
          
          {/* Filters, Manual Invoice Button, & Search Bar */}
          <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Status Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 text-xs font-bold">
              <button
                type="button"
                onClick={() => setInvoiceStatusFilter('all')}
                className={`px-3 py-1.5 rounded-xl transition-colors cursor-pointer ${
                  invoiceStatusFilter === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                الكل ({warehouseOrders.length})
              </button>

              <button
                type="button"
                onClick={() => setInvoiceStatusFilter('pending')}
                className={`px-3 py-1.5 rounded-xl transition-colors cursor-pointer ${
                  invoiceStatusFilter === 'pending'
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                بانتظار الشحن ({pendingCount})
              </button>

              <button
                type="button"
                onClick={() => setInvoiceStatusFilter('shipping')}
                className={`px-3 py-1.5 rounded-xl transition-colors cursor-pointer ${
                  invoiceStatusFilter === 'shipping'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                مع المندوب ({shippingCount})
              </button>

              <button
                type="button"
                onClick={() => setInvoiceStatusFilter('completed')}
                className={`px-3 py-1.5 rounded-xl transition-colors cursor-pointer ${
                  invoiceStatusFilter === 'completed'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                تم التسليم ({completedCount})
              </button>

              <button
                type="button"
                onClick={() => setInvoiceStatusFilter('manual')}
                className={`px-3 py-1.5 rounded-xl transition-colors cursor-pointer ${
                  invoiceStatusFilter === 'manual'
                    ? 'bg-purple-600 text-white'
                    : 'bg-purple-50 text-purple-800 hover:bg-purple-100'
                }`}
              >
                فواتير يدوية ({manualInvoicesCount})
              </button>
            </div>

            {/* Actions: Manual Invoice + Search Input */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setIsManualInvoiceModalOpen(true)}
                className="px-3.5 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-black flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إصدار فاتورة يدوية ✍️</span>
              </button>

              <div className="relative w-full sm:w-56">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="بحث برقم الفاتورة أو الصيدلية..."
                  className="w-full pr-9 pl-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
                />
              </div>
            </div>
          </div>

          {/* Invoices List */}
          {filteredOrders.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 text-slate-400 text-xs space-y-2">
              <Receipt className="w-8 h-8 text-slate-300 mx-auto" />
              <p>لا توجد فواتير أو طلبيات مطابقة للبحث أو الفلتر المحدد حالياً.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map(order => {
                const invoiceCode = order.invoiceNumber || `INV-${order.orderId.replace(/[^0-9]/g, '').slice(-5) || '10482'}`;
                const isDelivered = order.status === 'completed' || order.status === 'delivered';
                const isManual = order.orderId.includes('MAN');

                return (
                  <div 
                    key={order.orderId}
                    className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-5 border border-slate-200 shadow-xs hover:border-indigo-200 transition-colors space-y-3"
                  >
                    {/* Header Row */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-black text-xs bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-lg border border-indigo-200">
                            فاتورة #{invoiceCode}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">
                            طلب #{order.orderId}
                          </span>
                          {getOrderStatusBadge(order.status)}
                          {isManual ? (
                            <span className="text-[10px] bg-purple-50 text-purple-800 font-bold px-2 py-0.5 rounded-full border border-purple-200">
                              إصدار يدوي ✍️
                            </span>
                          ) : (
                            <span className="text-[10px] bg-emerald-50 text-emerald-800 font-bold px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              مرحّلة بالبريدج آلياً
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-slate-700 flex items-center gap-2 flex-wrap">
                          <span>المشتري: <strong className="text-slate-900 font-bold">{order.buyerPharmacyName}</strong></span>
                          <span>•</span>
                          <span>هاتف: <strong className="font-mono text-slate-900">{order.buyerPhone}</strong></span>
                          <span>•</span>
                          <span className="text-slate-500">العنوان: {order.buyerAddress}</span>
                        </div>
                      </div>

                      {/* Right Total Box */}
                      <div className="text-right sm:text-left shrink-0">
                        <div className="text-xs text-slate-400">
                          {new Date(order.createdAt).toLocaleDateString('ar-EG')} - {new Date(order.createdAt).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                        </div>
                        <div className="text-lg font-black text-indigo-900 font-mono">
                          {(order.netTotal || order.total || 0).toLocaleString()} <span className="text-xs font-bold text-slate-500">ج.م</span>
                        </div>
                      </div>
                    </div>

                    {/* Items Pill Summary */}
                    <div className="bg-slate-50 rounded-xl p-3 text-xs space-y-1.5">
                      <div className="font-bold text-slate-600 text-[11px]">
                        الأصناف ({order.items.length} أصناف):
                      </div>
                      <div className="divide-y divide-slate-200/60">
                        {order.items.map((it, idx) => (
                          <div key={idx} className="py-1 flex items-center justify-between text-slate-800">
                            <div className="flex items-center gap-2">
                              <span className="font-bold">{it.name}</span>
                              <span className="text-slate-500 font-mono">× {it.quantity} {it.unit || 'علبة'}</span>
                            </div>
                            <span className="font-mono font-bold text-slate-900">
                              {it.totalPrice.toLocaleString()} ج.م
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedInvoiceOrder(order)}
                        className="px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5 text-slate-600" />
                        <span>معاينة وطباعة الفاتورة</span>
                      </button>

                      {/* Status progression triggers */}
                      <div className="flex items-center gap-2">
                        {order.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => onUpdateOrderStatus(order.orderId, 'processing')}
                            className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs transition-colors cursor-pointer shadow-xs"
                          >
                            تجهيز الشحنة
                          </button>
                        )}

                        {order.status === 'processing' && (
                          <button
                            type="button"
                            onClick={() => onUpdateOrderStatus(order.orderId, 'shipping')}
                            className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            <span>تسليم لمندوب الشحن</span>
                          </button>
                        )}

                        {order.status === 'shipping' && (
                          <button
                            type="button"
                            onClick={() => onUpdateOrderStatus(order.orderId, 'completed')}
                            className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>تأكيد التسليم واستلام الكاش</span>
                          </button>
                        )}

                        {isDelivered && (
                          <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            معاملة مكتملة ومسددة
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: INVENTORY (Bridge Synced + Manual Products + Excel Upload) */}
      {activeTab === 'inventory' && (
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-xs overflow-hidden space-y-4 p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-black text-slate-900">
                لستة ومخزون أصناف المستودع
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                تُحدث الأرصدة آلياً عبر البريدج، أو يمكنك إضافة أصناف يدوياً ورفع لستة إكسل
              </p>
            </div>

            {/* Action Buttons: Add Manual Product & Excel Upload */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setIsManualProductModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة صنف يدوي ✍️</span>
              </button>

              <button
                type="button"
                onClick={() => setIsExcelBatchModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>رفع لستة إكسل / دفعة 📊</span>
              </button>

              {/* Search */}
              <div className="relative w-full sm:w-60">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={inventorySearch}
                  onChange={e => setInventorySearch(e.target.value)}
                  placeholder="بحث باسم الدواء أو الكود..."
                  className="w-full pr-9 pl-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
                />
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 font-bold bg-slate-50/70">
                  <th className="p-3">كود الصنف</th>
                  <th className="p-3">اسم الدواء / المستحضر</th>
                  <th className="p-3">الشركة المنتجة</th>
                  <th className="p-3 text-center">الرصيد المتاح</th>
                  <th className="p-3 text-left">السعر الرسمي</th>
                  <th className="p-3 text-center">الخصم %</th>
                  <th className="p-3 text-left">صافي الجملة</th>
                  <th className="p-3 text-center">المصدر</th>
                  <th className="p-3 text-center">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInventory.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-8 text-center text-slate-400">
                      لا توجد أصناف مسجلة بالمخزن حالياً. اضغط "إضافة صنف يدوي" أو "رفع لستة إكسل".
                    </td>
                  </tr>
                ) : (
                  filteredInventory.map(item => {
                    const isManual = item.id.includes('MAN') || item.productCode.includes('PRD-');

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="p-3 font-mono text-[11px] font-bold text-slate-600">
                          {item.productCode}
                        </td>
                        <td className="p-3 font-black text-slate-900">
                          {item.name}
                          {item.bonus && (
                            <span className="mr-2 text-[10px] bg-amber-50 text-amber-800 px-1.5 py-0.5 rounded font-bold border border-amber-200">
                              بونص: {item.bonus}
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-slate-600">
                          {item.companyName}
                        </td>
                        <td className="p-3 text-center font-mono font-bold">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] ${
                            item.quantity > 10 ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'
                          }`}>
                            {item.quantity} {item.unit || 'علبة'}
                          </span>
                        </td>
                        <td className="p-3 text-left font-mono text-slate-500">
                          {item.sellingPrice.toFixed(2)} ج
                        </td>
                        <td className="p-3 text-center font-mono font-black text-emerald-700">
                          {item.discount}%
                        </td>
                        <td className="p-3 text-left font-mono font-black text-slate-900">
                          {item.netPrice.toFixed(2)} ج
                        </td>
                        <td className="p-3 text-center">
                          {isManual ? (
                            <span className="inline-flex items-center gap-1 text-[10px] text-purple-700 font-bold bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200">
                              يدوي ✍️
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              بريدج ⚡
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              store.deleteWarehouseProduct(item.id);
                              setToastMessage({ text: 'تم حذف الصنف من لستة المخزن بنجاح', type: 'success' });
                            }}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="حذف الصنف"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: DESKTOP BRIDGE LIVE MONITOR */}
      {activeTab === 'bridge' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200 shadow-xs p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-black text-slate-900">سجل تدقيق وفحص عمليات البريدج المحلي</h3>
                <p className="text-xs text-slate-500">مراقبة استجابة السيرفر، فحص الرصيد اللحظي، ومزامنة الفواتير</p>
              </div>

              <span className={`text-xs font-mono px-3 py-1 rounded-xl font-bold border flex items-center gap-1.5 ${
                orgaGateway.getMode() === 'mock'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
              }`}>
                <span className={`w-2 h-2 rounded-full ${orgaGateway.getMode() === 'mock' ? 'bg-amber-500' : 'bg-emerald-500 animate-pulse'}`} />
                {orgaGateway.getMode() === 'mock' ? 'وضع المحاكاة التجريبي (Mock Simulator)' : 'حالة الربط: بوابة Orga نشطة'}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 font-bold bg-slate-50/70">
                    <th className="p-3">الوقت</th>
                    <th className="p-3">نوع العملية</th>
                    <th className="p-3">التفاصيل والنتيجة</th>
                    <th className="p-3 text-center">الاستجابة</th>
                    <th className="p-3 text-center">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {syncLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-slate-400">
                        لا توجد سجلات أخطاء، البريدج يعمل بكفاءة تامة.
                      </td>
                    </tr>
                  ) : (
                    syncLogs.slice(0, 10).map((log, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/60">
                        <td className="p-3 font-mono text-slate-500">
                          {new Date(log.startedAt).toLocaleTimeString('ar-EG')}
                        </td>
                        <td className="p-3 font-bold text-slate-800">
                          {log.type === 'stock_check' ? 'فحص رصيد لحظي' :
                           log.type === 'invoice_write' ? 'إصدار وترحيل فاتورة' :
                           log.type === 'inventory_sync' ? 'مزامنة الكتالوج الكامل' : log.type}
                        </td>
                        <td className="p-3 text-slate-600">
                          {log.errorMessage ? `خطأ: ${log.errorMessage}` : `تمت معالجة ${log.recordsProcessed || 1} حركة بنجاح`}
                        </td>
                        <td className="p-3 text-center font-mono text-slate-500">
                          18ms
                        </td>
                        <td className="p-3 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            log.status === 'completed' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
                          }`}>
                            {log.status === 'completed' ? 'ناجح' : 'خطأ'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: Manual Invoice Creation */}
      {isManualInvoiceModalOpen && (
        <ManualInvoiceModal
          warehouseId={warehouse.id}
          warehouseProducts={warehouseProducts}
          onClose={() => setIsManualInvoiceModalOpen(false)}
          onSuccess={order => {
            setIsManualInvoiceModalOpen(false);
            setToastMessage({ text: `تم إصدار الفاتورة اليدوية #${order.invoiceNumber || order.orderId} بنجاح 🎉`, type: 'success' });
          }}
        />
      )}

      {/* MODAL 2: Add Manual Product */}
      {isManualProductModalOpen && (
        <ManualProductModal
          warehouseId={warehouse.id}
          onClose={() => setIsManualProductModalOpen(false)}
          onSuccess={() => {
            setIsManualProductModalOpen(false);
            setToastMessage({ text: 'تمت إضافة الصنف إلى لستة المستودع بنجاح 🟢', type: 'success' });
          }}
        />
      )}

      {/* MODAL 3: Excel Batch Upload */}
      {isExcelBatchModalOpen && (
        <ExcelBatchModal
          warehouseId={warehouse.id}
          onClose={() => setIsExcelBatchModalOpen(false)}
          onSuccess={count => {
            setIsExcelBatchModalOpen(false);
            setToastMessage({ text: `تم استيراد ${count} صنف إلى لستة المستودع بنجاح 📊`, type: 'success' });
          }}
        />
      )}

      {/* MODAL 4: Official Tax Invoice Preview & Print Modal */}
      {selectedInvoiceOrder && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150" dir="rtl">
          <div 
            className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl border border-slate-200 flex flex-col max-h-[92vh]"
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Top Actions */}
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-indigo-400" />
                <h3 className="font-black text-sm">
                  فاتورة معتمدة #{selectedInvoiceOrder.invoiceNumber || selectedInvoiceOrder.orderId}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>طباعة الفاتورة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedInvoiceOrder(null)}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Printable Invoice Body */}
            <div className="p-6 sm:p-8 overflow-y-auto space-y-6 flex-1 text-slate-800 bg-white" id="printable-invoice">
              
              {/* Header */}
              <div className="flex items-start justify-between border-b-2 border-slate-900 pb-5">
                <div>
                  <h2 className="text-xl font-black text-slate-900">{warehouse.name}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">{warehouse.address} • هاتف: {warehouse.phone}</p>
                  <p className="text-xs text-slate-500">سجل تجاري وترخيص توزيع أدوية معتمد</p>
                </div>
                <div className="text-left font-mono">
                  <div className="text-base font-black text-indigo-900">
                    #{selectedInvoiceOrder.invoiceNumber || `INV-${selectedInvoiceOrder.orderId.slice(-5)}`}
                  </div>
                  <div className="text-xs text-slate-500">
                    التاريخ: {new Date(selectedInvoiceOrder.createdAt).toLocaleDateString('ar-EG')}
                  </div>
                  <div className="text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 rounded font-bold mt-1">
                    {selectedInvoiceOrder.orderId.includes('MAN') ? 'فاتورة يدوية موثقة' : 'إصدار إلكتروني موثق عبر البريدج'}
                  </div>
                </div>
              </div>

              {/* Client Box */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 block font-bold mb-1">بيانات العميل (الصيدلية المستلمة):</span>
                  <div className="font-black text-slate-900 text-sm">{selectedInvoiceOrder.buyerPharmacyName}</div>
                  <div className="text-slate-600 mt-0.5">الهاتف: {selectedInvoiceOrder.buyerPhone}</div>
                  <div className="text-slate-600">العنوان: {selectedInvoiceOrder.buyerAddress}</div>
                </div>

                <div>
                  <span className="text-slate-400 block font-bold mb-1">تفاصيل الشحن والدفع:</span>
                  <div className="text-slate-700">طريقة الدفع: <strong>نقداً عند الاستلام (كاش مع المندوب)</strong></div>
                  <div className="text-slate-700">رقم المعاملة: <strong className="font-mono">{selectedInvoiceOrder.orderId}</strong></div>
                  <div className="text-slate-700">حالة الفاتورة: <strong className="text-emerald-700">معتمدة ومرحّلة في النظام</strong></div>
                </div>
              </div>

              {/* Items Table */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <th className="p-3">#</th>
                      <th className="p-3">اسم الصنف / الدواء</th>
                      <th className="p-3 text-center">الكمية</th>
                      <th className="p-3 text-left">سعر الجمهور</th>
                      <th className="p-3 text-center">الخصم</th>
                      <th className="p-3 text-left">صافي السعر</th>
                      <th className="p-3 text-left">الإجمالي</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedInvoiceOrder.items.map((it, idx) => (
                      <tr key={idx}>
                        <td className="p-3 font-mono text-slate-400">{idx + 1}</td>
                        <td className="p-3 font-bold text-slate-900">{it.name}</td>
                        <td className="p-3 text-center font-mono font-bold">{it.quantity} {it.unit || 'علبة'}</td>
                        <td className="p-3 text-left font-mono text-slate-500">{(it.unitPrice / (1 - (it.discount || 20) / 100)).toFixed(2)} ج</td>
                        <td className="p-3 text-center font-mono font-bold text-emerald-700">{it.discount || 20}%</td>
                        <td className="p-3 text-left font-mono font-bold">{it.unitPrice.toFixed(2)} ج</td>
                        <td className="p-3 text-left font-mono font-black text-slate-900">{it.totalPrice.toFixed(2)} ج</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals Box */}
              <div className="flex justify-end">
                <div className="w-64 space-y-2 text-xs border border-slate-200 p-4 rounded-2xl bg-slate-50">
                  <div className="flex justify-between text-slate-600">
                    <span>إجمالي الأصناف:</span>
                    <span className="font-mono font-bold">{(selectedInvoiceOrder.subtotal || selectedInvoiceOrder.total).toFixed(2)} ج</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-bold">
                    <span>الخصومات الممنوحة:</span>
                    <span className="font-mono">{(selectedInvoiceOrder.discount || 0).toFixed(2)} ج</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>مصاريف التوصيل:</span>
                    <span className="font-mono font-bold text-emerald-600">مجاناً</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-300 pt-2 text-sm font-black text-indigo-950">
                    <span>الصافي المطلوب سداده:</span>
                    <span className="font-mono">{(selectedInvoiceOrder.netTotal || selectedInvoiceOrder.total).toFixed(2)} ج.م</span>
                  </div>
                </div>
              </div>

              {/* Footer Stamp */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                <div>تم إصدار الفاتورة واعتمادها في نظام المستودع</div>
                <div className="flex items-center gap-1 font-bold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>فاتورة إلكترونية معتمدة</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: Warehouse Add / Edit Modal (Admin) */}
      {(showAddWarehouseModal || editingWarehouse) && (
        <WarehouseFormModal
          isOpen={true}
          warehouseToEdit={editingWarehouse}
          onClose={() => {
            setShowAddWarehouseModal(false);
            setEditingWarehouse(null);
          }}
          onSuccess={msg => {
            setShowAddWarehouseModal(false);
            setEditingWarehouse(null);
            setToastMessage({ text: msg, type: 'success' });
          }}
        />
      )}

      {/* MODAL 6: Confirm Delete Warehouse */}
      {confirmDeleteWhId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in" dir="rtl">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-200 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto border border-rose-200">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900">تأكيد حذف المستودع</h3>
              <p className="text-xs text-slate-500 mt-1">
                هل أنت متأكد من حذف هذا المستودع نهائياً من المنصة مع جميع بياناته وأصنافه؟
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  if (onDeleteWarehouse) {
                    onDeleteWarehouse(confirmDeleteWhId);
                  } else {
                    store.deleteWarehouse(confirmDeleteWhId);
                  }
                  setConfirmDeleteWhId(null);
                  setToastMessage({ text: 'تم حذف المستودع وجميع بياناته بنجاح 🗑️', type: 'success' });
                }}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs transition-colors shadow-xs cursor-pointer"
              >
                نعم، احذف نهائياً
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteWhId(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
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

// -------------------------------------------------------------
// SUB-COMPONENT: Manual Invoice Modal
// -------------------------------------------------------------
interface ManualInvoiceModalProps {
  warehouseId: string;
  warehouseProducts: WarehouseProduct[];
  onClose: () => void;
  onSuccess: (order: Order) => void;
}

const ManualInvoiceModal: React.FC<ManualInvoiceModalProps> = ({
  warehouseId,
  warehouseProducts,
  onClose,
  onSuccess,
}) => {
  const [buyerName, setBuyerName] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerAddress, setBuyerAddress] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState(`INV-MAN-${Date.now().toString().slice(-5)}`);
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Items in the manual invoice
  const [items, setItems] = useState<Array<{
    productId: string;
    productCode: string;
    name: string;
    companyName: string;
    unit: string;
    quantity: number;
    sellingPrice: number;
    discount: number;
    unitPrice: number;
    totalPrice: number;
  }>>([]);

  // Form row state
  const [selectedProductId, setSelectedProductId] = useState('');
  const [customName, setCustomName] = useState('');
  const [customCompany, setCustomCompany] = useState('');
  const [itemQty, setItemQty] = useState(10);
  const [itemPrice, setItemPrice] = useState(100);
  const [itemDiscount, setItemDiscount] = useState(25);

  const netCalculatedPrice = Math.max(0, Math.round((itemPrice * (1 - itemDiscount / 100)) * 100) / 100);

  const handleSelectExistingProduct = (prodId: string) => {
    setSelectedProductId(prodId);
    if (prodId === 'custom') {
      setCustomName('');
      setCustomCompany('');
      setItemPrice(100);
      setItemDiscount(25);
    } else {
      const p = warehouseProducts.find(wp => wp.id === prodId);
      if (p) {
        setCustomName(p.name);
        setCustomCompany(p.companyName);
        setItemPrice(p.sellingPrice);
        setItemDiscount(p.discount);
      }
    }
  };

  const handleAddItem = () => {
    if (!customName.trim()) {
      setErrorMessage('يرجى تحديد أو كتابة اسم الصنف أولاً');
      return;
    }
    setErrorMessage('');

    const unitPrice = netCalculatedPrice;
    const totalPrice = unitPrice * itemQty;

    setItems(prev => [
      ...prev,
      {
        productId: selectedProductId !== 'custom' ? selectedProductId : 'prod-man-' + Date.now().toString(36),
        productCode: selectedProductId !== 'custom' ? (warehouseProducts.find(p => p.id === selectedProductId)?.productCode || '') : 'MAN-' + Math.random().toString(36).slice(2, 6).toUpperCase(),
        name: customName.trim(),
        companyName: customCompany.trim() || 'شركة أدوية',
        unit: 'علبة',
        quantity: itemQty,
        sellingPrice: itemPrice,
        discount: itemDiscount,
        unitPrice,
        totalPrice,
      }
    ]);

    // Reset item row
    setSelectedProductId('');
    setCustomName('');
    setCustomCompany('');
    setItemQty(10);
  };

  const handleRemoveItem = (index: number) => {
    setItems(prev => prev.filter((_, idx) => idx !== index));
  };

  const subtotal = items.reduce((acc, it) => acc + (it.sellingPrice * it.quantity), 0);
  const netTotal = items.reduce((acc, it) => acc + it.totalPrice, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyerName.trim() || !buyerPhone.trim()) {
      setErrorMessage('يرجى إدخال اسم الصيدلية ورقم الهاتف');
      return;
    }
    if (items.length === 0) {
      setErrorMessage('يرجى إضافة صنف واحد على الأقل للفاتورة');
      return;
    }

    const res = store.createManualWarehouseInvoice({
      warehouseId,
      buyerPharmacyName: buyerName.trim(),
      buyerPhone: buyerPhone.trim(),
      buyerAddress: buyerAddress.trim(),
      invoiceNumber: invoiceNumber.trim(),
      items,
      notes: notes.trim(),
    });

    if (res.success && res.order) {
      onSuccess(res.order);
    } else {
      setErrorMessage(res.error || 'تعذر إصدار الفاتورة');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150" dir="rtl">
      <div 
        className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-purple-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center shadow-xs">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900">
                إصدار فاتورة يدوية مانيوال لصيدلية
              </h3>
              <p className="text-[11px] text-slate-500">
                تسجيل فاتورة بيع مباشرة وحجز أصنافها في المخزن
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-200/60 text-slate-600 hover:text-slate-900 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMessage && (
          <div className="mx-4 mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
          {/* Client Details */}
          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 space-y-3">
            <h4 className="text-xs font-black text-slate-800">بيانات الصيدلية المشترية</h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">اسم الصيدلية *</label>
                <input
                  type="text"
                  value={buyerName}
                  onChange={e => setBuyerName(e.target.value)}
                  placeholder="صيدلية الأمل الحديثة"
                  required
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-purple-600 bg-white"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">رقم الهاتف *</label>
                <input
                  type="tel"
                  value={buyerPhone}
                  onChange={e => setBuyerPhone(e.target.value)}
                  placeholder="010XXXXXXXX"
                  required
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-purple-600 bg-white"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">رقم الفاتورة</label>
                <input
                  type="text"
                  value={invoiceNumber}
                  onChange={e => setInvoiceNumber(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-purple-600 bg-white"
                />
              </div>
            </div>
            <div>
              <label className="text-[11px] font-bold text-slate-600 block mb-1">العنوان التفصيلي</label>
              <input
                type="text"
                value={buyerAddress}
                onChange={e => setBuyerAddress(e.target.value)}
                placeholder="الشارع، الحي، المحافظة..."
                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-purple-600 bg-white"
              />
            </div>
          </div>

          {/* Add Items to Invoice */}
          <div className="border border-slate-200 rounded-2xl p-3.5 space-y-3">
            <h4 className="text-xs font-black text-slate-800">إضافة أصناف للفاتورة</h4>
            
            {/* Quick Pick or Custom */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">اختيار من مخزون المستودع</label>
                <select
                  value={selectedProductId}
                  onChange={e => handleSelectExistingProduct(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-purple-600 bg-white"
                >
                  <option value="">-- اختر صنفاً من المخزون أو كتابة يدوية --</option>
                  <option value="custom">✍️ صنف مخصص (كتابة يدوية)</option>
                  {warehouseProducts.map(wp => (
                    <option key={wp.id} value={wp.id}>
                      {wp.name} ({wp.companyName}) - متبقي {wp.quantity} علبة
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">اسم الصنف / الدواء *</label>
                <input
                  type="text"
                  value={customName}
                  onChange={e => setCustomName(e.target.value)}
                  placeholder="اسم الدواء والتركيز"
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-purple-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">الكمية</label>
                <input
                  type="number"
                  min="1"
                  value={itemQty}
                  onChange={e => setItemQty(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-purple-600"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">سعر البيع</label>
                <input
                  type="number"
                  value={itemPrice}
                  onChange={e => setItemPrice(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-purple-600"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">الخصم %</label>
                <input
                  type="number"
                  value={itemDiscount}
                  onChange={e => setItemDiscount(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-purple-600"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">صافي القطعة</label>
                <div className="px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-900 text-xs font-mono font-black">
                  {netCalculatedPrice} ج
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAddItem}
              className="w-full py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إدراج الصنف في الفاتورة</span>
            </button>
          </div>

          {/* Items In Invoice Table */}
          {items.length > 0 && (
            <div className="border border-slate-200 rounded-2xl overflow-hidden">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="bg-slate-100 font-bold text-slate-700 border-b border-slate-200">
                    <th className="p-2.5">الصنف</th>
                    <th className="p-2.5 text-center">الكمية</th>
                    <th className="p-2.5 text-left">الصافي</th>
                    <th className="p-2.5 text-left">الإجمالي</th>
                    <th className="p-2.5 text-center">حذف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="p-2.5 font-bold text-slate-900">{it.name}</td>
                      <td className="p-2.5 text-center font-mono">{it.quantity} علبة</td>
                      <td className="p-2.5 text-left font-mono">{it.unitPrice.toFixed(2)} ج</td>
                      <td className="p-2.5 text-left font-mono font-bold text-slate-900">{it.totalPrice.toFixed(2)} ج</td>
                      <td className="p-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          className="text-rose-500 hover:text-rose-700 p-1"
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="p-3 bg-slate-50 flex items-center justify-between text-xs border-t border-slate-200">
                <span className="font-bold text-slate-700">الصافي الإجمالي للفاتورة:</span>
                <span className="text-base font-black text-indigo-900 font-mono">{netTotal.toFixed(2)} ج.م</span>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-black text-xs shadow-xs transition-colors cursor-pointer"
            >
              حفظ وإصدار الفاتورة اليدوية الآن
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// -------------------------------------------------------------
// SUB-COMPONENT: Manual Product Modal
// -------------------------------------------------------------
interface ManualProductModalProps {
  warehouseId: string;
  onClose: () => void;
  onSuccess: () => void;
}

const ManualProductModal: React.FC<ManualProductModalProps> = ({
  warehouseId,
  onClose,
  onSuccess,
}) => {
  const [name, setName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [productCode, setProductCode] = useState('');
  const [unit, setUnit] = useState('علبة');
  const [sellingPrice, setSellingPrice] = useState(100);
  const [discount, setDiscount] = useState(25);
  const [quantity, setQuantity] = useState(50);
  const [bonus, setBonus] = useState('');

  const netPrice = Math.max(0, Math.round((sellingPrice * (1 - discount / 100)) * 100) / 100);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    store.addWarehouseProduct({
      warehouseId,
      name: name.trim(),
      companyName: companyName.trim() || 'شركة أدوية',
      productCode: productCode.trim() || undefined,
      unit,
      sellingPrice: Number(sellingPrice),
      discount: Number(discount),
      quantity: Number(quantity),
      bonus: bonus.trim() || undefined,
    });

    onSuccess();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150" dir="rtl">
      <div 
        className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-indigo-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Package className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900">
                إضافة صنف دواء يدوي إلى لستة المستودع
              </h3>
              <p className="text-[11px] text-slate-500">
                تسجيل صنف مباشر للبيع خارج مزامنة البريدج
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-200/60 text-slate-600 hover:text-slate-900 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto space-y-3.5 flex-1">
          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">اسم الدواء / المستحضر *</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="مثال: كيتوفان 50 مجم كبسول"
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الشركة المنتجة</label>
              <input
                type="text"
                value={companyName}
                onChange={e => setCompanyName(e.target.value)}
                placeholder="العامرية، فاركو، إيبيكو..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">كود الصنف / الباركود</label>
              <input
                type="text"
                value={productCode}
                onChange={e => setProductCode(e.target.value)}
                placeholder="اتركه فارغاً للتوليد الآلي"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-indigo-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">سعر البيع (ج.م)</label>
              <input
                type="number"
                value={sellingPrice}
                onChange={e => setSellingPrice(Number(e.target.value))}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-indigo-600"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الخصم %</label>
              <input
                type="number"
                value={discount}
                onChange={e => setDiscount(Number(e.target.value))}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-indigo-600"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">صافي الجملة</label>
              <div className="px-3 py-2 rounded-xl bg-slate-100 text-slate-900 text-xs font-mono font-black">
                {netPrice} ج
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الكمية المتاحة (الرصيد)</label>
              <input
                type="number"
                value={quantity}
                onChange={e => setQuantity(Number(e.target.value))}
                required
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 font-mono focus:outline-none focus:border-indigo-600"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">البونص إن وُجد</label>
              <input
                type="text"
                value={bonus}
                onChange={e => setBonus(e.target.value)}
                placeholder="10+1 بونص"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-xs transition-colors cursor-pointer"
            >
              إضافة الصنف الآن
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// -------------------------------------------------------------
// SUB-COMPONENT: Excel & Bulk Batch Upload Modal
// -------------------------------------------------------------
interface ExcelBatchModalProps {
  warehouseId: string;
  onClose: () => void;
  onSuccess: (count: number) => void;
}

const ExcelBatchModal: React.FC<ExcelBatchModalProps> = ({
  warehouseId,
  onClose,
  onSuccess,
}) => {
  const [pasteData, setPasteData] = useState('');
  const [selectedFileName, setSelectedFileName] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsedItems, setParsedItems] = useState<ParsedWarehouseExcelItem[]>([]);

  const handleParse = (text: string) => {
    setPasteData(text);
    setSelectedFileName('');
    setParseError(null);
    if (!text.trim()) {
      setParsedItems([]);
      return;
    }
    const result = parseWarehouseExcelText(text);
    if (result.length === 0) {
      setParseError('لم يتم العثور على صفوف صالحة داخل النص الملصق.');
    }
    setParsedItems(result);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFileName(file.name);
    setParseError(null);
    try {
      const result = await parseWarehouseExcelFile(file);
      if (result.length === 0) {
        setParsedItems([]);
        setParseError('لم يتم العثور على أصناف صالحة داخل الملف. تأكد من أعمدة الاسم والسعر.');
      } else {
        setParsedItems(result);
      }
    } catch (err: any) {
      setParsedItems([]);
      setParseError(err?.message || 'تعذر قراءة ملف الإكسل، تأكد من صلاحية الملف (.xlsx/.xls/.csv)');
    }
  };

  const handleImport = () => {
    if (parsedItems.length === 0) return;
    const res = store.uploadWarehouseInventoryBatch(warehouseId, parsedItems);
    onSuccess(res.added + res.updated);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150" dir="rtl">
      <div 
        className="w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-emerald-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900">
                رفع شيت إكسل / لصق لستة الأصناف دفعة واحدة
              </h3>
              <p className="text-[11px] text-slate-500">
                استيراد كتالوج كامل للأدوية والأسعار ونسب الخصم (.xlsx / .xls / .csv)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-200/60 text-slate-600 hover:text-slate-900 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
          <div className="flex items-center justify-between gap-2 bg-emerald-50/70 border border-emerald-200 rounded-2xl p-3">
            <span className="text-[11px] text-slate-700 font-bold">
              يمكنك تحميل ملف النموذج وتعبئته في Excel ثم إعادة رفعه هنا.
            </span>
            <button
              type="button"
              onClick={() => downloadWarehouseExcelTemplate()}
              className="shrink-0 px-3 py-1.5 rounded-xl bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-800 text-xs font-black flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تحميل نموذج (.xlsx)</span>
            </button>
          </div>

          {/* File Upload Trigger */}
          <div className="p-4 border-2 border-dashed border-emerald-300 rounded-2xl bg-emerald-50/40 text-center space-y-2">
            <Upload className="w-7 h-7 text-emerald-600 mx-auto" />
            <div className="text-xs font-bold text-slate-700">اختر ملف Excel أو CSV من جهازك</div>
            <input
              type="file"
              accept=".csv,.txt,.tsv,.xlsx,.xls"
              onChange={handleFileUpload}
              className="text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:bg-emerald-600 file:text-white file:font-bold cursor-pointer"
            />
            {selectedFileName && (
              <div className="text-[11px] font-bold text-emerald-700">تم اختيار: {selectedFileName}</div>
            )}
          </div>

          <div className="text-center text-xs text-slate-400 font-bold">أو الصق البيانات مباشرة أدناه</div>

          {/* Paste area */}
          <div>
            <textarea
              rows={4}
              value={pasteData}
              onChange={e => handleParse(e.target.value)}
              placeholder={`انسخ والصق أعمدة الإكسل هنا:\nاسم الدواء, سعر البيع, الخصم, الكمية, الشركة\nبنادول إكسترا, 60, 22, 100, جلاكسو\nكونجستال أقراص, 45, 25, 80, سيجما`}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono text-slate-800 focus:outline-none focus:border-emerald-600 bg-slate-50/50"
            />
          </div>

          {parseError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}

          {/* Preview Table */}
          {parsedItems.length > 0 && (
            <div className="border border-slate-200 rounded-2xl overflow-hidden">
              <div className="p-2.5 bg-slate-100 text-xs font-black text-slate-800 flex items-center justify-between">
                <span>معاينة الأصناف الجاهزة للاستيراد ({parsedItems.length} صنف)</span>
                <span className="text-emerald-700 text-[11px]">جاهز للاعتماد</span>
              </div>
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 text-xs">
                {parsedItems.slice(0, 15).map((it, idx) => (
                  <div key={idx} className="p-2 flex items-center justify-between text-slate-800">
                    <span className="font-bold">{it.name}</span>
                    <span className="text-slate-500 font-mono">سعر: {it.sellingPrice} ج | خصم: {it.discount}% | كمية: {it.quantity}</span>
                  </div>
                ))}
                {parsedItems.length > 15 && (
                  <div className="p-2 text-center text-slate-400 text-[11px]">
                    ... و {parsedItems.length - 15} أصناف أخرى
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={handleImport}
              disabled={parsedItems.length === 0}
              className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              اعتماد واستيراد {parsedItems.length} صنف إلى المخزن الآن
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
