import React from 'react';
import { 
  Building2, 
  Layers, 
  Store, 
  Server, 
  Truck, 
  ChevronLeft, 
  FileSpreadsheet, 
  Receipt, 
  Activity, 
  CheckCircle2, 
  Wifi, 
  Download, 
  Clock,
  ArrowRight,
  ShieldCheck,
  PackagePlus
} from 'lucide-react';
import { Warehouse, Order, WarehouseProduct } from '../types';
import { AppLogo } from './AppLogo';
import { orgaGateway } from '../services/orgaIntegration/orgaGatewayService';

interface WarehouseHomeViewProps {
  warehouse: Warehouse;
  orders: Order[];
  warehouseProducts: WarehouseProduct[];
  onGoToPortal: () => void;
  onGoToB2B: () => void;
}

export const WarehouseHomeView: React.FC<WarehouseHomeViewProps> = ({
  warehouse,
  orders,
  warehouseProducts,
  onGoToPortal,
  onGoToB2B,
}) => {
  const whId = warehouse?.id || 'wh-default';
  const connection = orgaGateway.getConnection(whId);
  const warehouseOrders = orders.filter(o => o.warehouseId === whId);
  const pendingOrders = warehouseOrders.filter(o => o.status === 'pending');
  const invoicedOrders = warehouseOrders.filter(o => o.status === 'invoiced' || !!o.invoiceNumber);

  return (
    <div className="space-y-4 sm:space-y-6 pb-28 md:pb-16 max-w-5xl mx-auto px-1 sm:px-2 select-none" dir="rtl">
      
      {/* 1. Warehouse Welcome Header */}
      <div className="flex items-center justify-between py-2 px-3 sm:px-4 bg-white/85 backdrop-blur-md rounded-2xl sm:rounded-3xl border border-white/90 shadow-2xs">
        <div className="flex items-center gap-2">
          <AppLogo size="sm" subtitle="بوابة الموردين والمخازن" />
        </div>

        <div className="flex items-center gap-2.5">
          <div className="text-left hidden sm:block">
            <div className="text-[10px] text-slate-400 font-bold leading-none">مرحباً بك</div>
            <div className="text-xs sm:text-sm font-black text-slate-900 truncate max-w-[200px]">
              {warehouse.name}
            </div>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-900 border border-indigo-200/80 text-[11px] font-bold">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="truncate max-w-[140px] sm:max-w-none">
              مستودع أدوية معتمد
            </span>
          </div>
        </div>
      </div>

      {/* 2. Headline */}
      <div className="text-center pt-2 sm:pt-4 px-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 border border-indigo-100 text-[11px] font-black text-indigo-800 shadow-2xs mb-2">
          <Server className="w-3.5 h-3.5 text-indigo-600" />
          <span>منظومة التوريد وفواتير الربط الرقمي المباشر</span>
        </div>
        <h1 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight">
          لوحة أعمال مستودع {warehouse.name}
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto mt-1 font-medium">
          اختر وجهتك لإدارة فواتيرك، أو عرض وطلب صفقات جملة الجملة بين المخازن
        </p>
      </div>

      {/* 3. The 2 Magnificent 3D Hero Choice Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
        
        {/* Choice 1: لوحة تحكم المخزن */}
        <div
          onClick={onGoToPortal}
          className="group relative p-4 sm:p-5 rounded-3xl card-3d border-t-4 border-t-indigo-600 cursor-pointer transition-all duration-200 hover:-translate-y-1.5 hover:shadow-xl flex flex-col justify-between overflow-hidden bg-gradient-to-b from-white via-white to-indigo-50/50"
        >
          {/* Ambient Glow */}
          <div className="absolute -top-12 -left-12 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none group-hover:bg-indigo-500/25 transition-all" />

          <div>
            {/* Top Badge & 3D Server Icon */}
            <div className="flex items-center justify-between mb-3.5">
              <span className="text-[10.5px] font-black bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-2.5 py-1 rounded-xl shadow-xs flex items-center gap-1">
                <Receipt className="w-3 h-3" />
                <span>برنامج الديسك توب & الفواتير</span>
              </span>

              {/* 3D Server Icon */}
              <div className="w-13 h-13 rounded-2xl bg-gradient-to-b from-indigo-100 to-indigo-200/60 border border-indigo-300/80 flex items-center justify-center shadow-md group-hover:scale-110 transition-transform duration-300">
                <svg viewBox="0 0 36 36" className="w-9 h-9 drop-shadow-sm" fill="none">
                  <defs>
                    <linearGradient id="srvTop" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#818CF8" />
                      <stop offset="100%" stopColor="#4338CA" />
                    </linearGradient>
                    <linearGradient id="srvBody" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#EEF2FF" />
                      <stop offset="100%" stopColor="#C7D2FE" />
                    </linearGradient>
                  </defs>
                  <rect x="5" y="7" width="26" height="8" rx="2" fill="url(#srvBody)" stroke="#4338CA" strokeWidth="1" />
                  <circle cx="9" cy="11" r="1.5" fill="#10B981" />
                  <line x1="14" y1="11" x2="26" y2="11" stroke="#4338CA" strokeWidth="1.5" strokeLinecap="round" />
                  <rect x="5" y="18" width="26" height="8" rx="2" fill="url(#srvBody)" stroke="#4338CA" strokeWidth="1" />
                  <circle cx="9" cy="22" r="1.5" fill="#10B981" />
                  <line x1="14" y1="22" x2="26" y2="22" stroke="#4338CA" strokeWidth="1.5" strokeLinecap="round" />
                  <circle cx="28" cy="22" r="1.5" fill="#F59E0B" />
                </svg>
              </div>
            </div>

            {/* Typography */}
            <h2 className="text-lg sm:text-xl font-black text-slate-900 group-hover:text-indigo-700 transition-colors">
              لوحة تحكم ومراقبة المخزن
            </h2>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed font-medium">
              داش بورد ومراقبة مباشرة، ومعرفة ومتابعة الفواتير الإلكترونية المعتمدة المتزامنة أوتوماتيكياً مع برنامج البريدج على الديسك توب.
            </p>

            {/* Feature Pills */}
            <div className="flex flex-wrap gap-1.5 mt-3">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-indigo-100/80 text-indigo-900">
                داش بورد ومراقبة حية
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-indigo-100/80 text-indigo-900">
                فواتير أوتوماتيك معتمدة
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-indigo-100/80 text-indigo-900">
                تطبيق الديسك توب بريدج
              </span>
            </div>
          </div>

          {/* Action Footer */}
          <div className="mt-4 pt-3 border-t border-indigo-100/80 flex items-center justify-between">
            <span className="text-[11px] font-mono font-bold text-slate-500">
              {warehouseProducts.length} صنف مسجل
            </span>
            <button
              type="button"
              className="btn-3d-purple px-4 py-2 rounded-xl text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-sm group-hover:shadow-md transition-all"
            >
              <span>دخول لوحة التحكم</span>
              <ChevronLeft className="w-3.5 h-3.5 stroke-[3] group-hover:-translate-x-1 transition-transform" />
            </button>
          </div>
        </div>

        {/* Choice 2: اطلب من مخزن (سوق جملة الجملة B2B) */}
        <div
          onClick={onGoToB2B}
          className="group relative p-4 sm:p-5 rounded-3xl card-3d border-t-4 border-t-sky-500 cursor-pointer transition-all duration-200 hover:-translate-y-1.5 hover:shadow-xl flex flex-col justify-between overflow-hidden bg-gradient-to-b from-white via-white to-sky-50/50"
        >
          {/* Ambient Glow */}
          <div className="absolute -top-12 -left-12 w-32 h-32 bg-sky-500/10 rounded-full blur-2xl pointer-events-none group-hover:bg-sky-500/25 transition-all" />

          <div>
            {/* Top Badge & 3D B2B Icon */}
            <div className="flex items-center justify-between mb-3.5">
              <span className="text-[10.5px] font-black bg-gradient-to-r from-sky-600 to-blue-600 text-white px-2.5 py-1 rounded-xl shadow-xs flex items-center gap-1">
                <Truck className="w-3 h-3" />
                <span>سوق B2B بين المخازن</span>
              </span>

              {/* 3D B2B Truck/Pallet Icon */}
              <div className="w-13 h-13 rounded-2xl bg-gradient-to-b from-sky-100 to-sky-200/60 border border-sky-300/80 flex items-center justify-center shadow-md group-hover:scale-110 transition-transform duration-300">
                <svg viewBox="0 0 36 36" className="w-9 h-9 drop-shadow-sm" fill="none">
                  <defs>
                    <linearGradient id="b2bGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#38BDF8" />
                      <stop offset="100%" stopColor="#0284C7" />
                    </linearGradient>
                  </defs>
                  <path d="M4 11 H22 V27 H4 Z" fill="url(#b2bGrad)" rx="2" />
                  <path d="M22 17 L29 17 L32 21 V27 H22 Z" fill="#0369A1" />
                  <circle cx="10" cy="27" r="3" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1.5" />
                  <circle cx="26" cy="27" r="3" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1.5" />
                  <line x1="8" y1="16" x2="18" y2="16" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
                  <line x1="8" y1="20" x2="15" y2="20" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </div>
            </div>

            {/* Typography */}
            <h2 className="text-lg sm:text-xl font-black text-slate-900 group-hover:text-sky-700 transition-colors">
              اطلب من مخزن
            </h2>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed font-medium">
              تصفح أصناف جملة الجملة المعروضة بين المخازن يومياً بشيتات إكسل مع خصومات تجارية كبرى للشراء والتبادل.
            </p>

            {/* Feature Pills */}
            <div className="flex flex-wrap gap-1.5 mt-3">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-sky-100/80 text-sky-900">
                جملة الجملة B2B
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-sky-100/80 text-sky-900">
                شيت إكسل يومي
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-sky-100/80 text-sky-900">
                أوامر توريد تجارية
              </span>
            </div>
          </div>

          {/* Action Footer */}
          <div className="mt-4 pt-3 border-t border-sky-100/80 flex items-center justify-between">
            <span className="text-[11px] font-mono font-bold text-sky-700">
              صفقات الجملة الكبرى
            </span>
            <button
              type="button"
              className="btn-3d-rose px-4 py-2 rounded-xl text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-sm group-hover:shadow-md transition-all"
            >
              <span>دخول جملة الجملة</span>
              <ChevronLeft className="w-3.5 h-3.5 stroke-[3] group-hover:-translate-x-1 transition-transform" />
            </button>
          </div>
        </div>

      </div>

      {/* 4. Live Desktop Bridge Agent & Invoices Widget */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200/90 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center shrink-0">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-black text-slate-900">
                  حالة برنامج البريدج (Desktop Bridge Agent)
                </h3>
                {orgaGateway.getMode() === 'mock' ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                    وضع المحاكاة التجريبي (Orga Simulator)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    متصل ببوابة OrgaLive
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {orgaGateway.getMode() === 'mock'
                  ? 'يعمل النظام حالياً على بيئة المحاكاة التجريبية المعزولة لتجهيز واختبار الفواتير.'
                  : `الحالة: ${connection?.status === 'connected' ? 'متصل' : 'قيد الانتظار'}${connection?.pingMs !== undefined ? ` • الاستجابة: ${connection.pingMs}ms` : ''}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onGoToPortal}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
            >
              <Receipt className="w-3.5 h-3.5 text-indigo-300" />
              <span>فحص الفواتير المتزامنة</span>
            </button>
          </div>
        </div>

        {/* 3 KPI Summary Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3.5">
          <div className="bg-slate-50 p-2.5 rounded-2xl border border-slate-100">
            <div className="text-[10px] font-bold text-slate-400">طلبات جديدة واردة</div>
            <div className="text-lg font-black text-amber-600 font-mono mt-0.5">
              {pendingOrders.length}
            </div>
          </div>
          <div className="bg-slate-50 p-2.5 rounded-2xl border border-slate-100">
            <div className="text-[10px] font-bold text-slate-400">أصناف اللستة بالمخزن</div>
            <div className="text-lg font-black text-indigo-600 font-mono mt-0.5">
              {warehouseProducts.length}
            </div>
          </div>
          <div className="bg-slate-50 p-2.5 rounded-2xl border border-slate-100">
            <div className="text-[10px] font-bold text-slate-400">فواتير إلكترونية مصدرة</div>
            <div className="text-lg font-black text-emerald-600 font-mono mt-0.5">
              {invoicedOrders.length}
            </div>
          </div>
          <div className="bg-slate-50 p-2.5 rounded-2xl border border-slate-100">
            <div className="text-[10px] font-bold text-slate-400">تغطية التوصيل</div>
            <div className="text-xs font-black text-slate-800 truncate mt-1">
              {warehouse.deliveryCoverage || 'القاهرة الكبرى والمحافظات'}
            </div>
          </div>
        </div>
      </div>

    </div>
  );
};
