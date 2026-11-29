import React from 'react';
import { ActiveTab } from '../types';

interface WarehouseBottomNavProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  onOpenDrawer: () => void;
  pendingOrdersCount?: number;
}

// 1. 3D Warehouse Home Icon
const Icon3DHome: React.FC<{ active: boolean }> = ({ active }) => (
  <div className={`relative w-5.5 h-5.5 flex items-center justify-center transition-transform duration-200 ${active ? 'scale-105' : 'group-hover:scale-105'}`}>
    <svg viewBox="0 0 36 36" className="w-full h-full drop-shadow-[0_2px_4px_rgba(79,70,229,0.3)]" fill="none">
      <defs>
        <linearGradient id="whHomeRoof" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#818CF8" />
          <stop offset="100%" stopColor="#4338CA" />
        </linearGradient>
        <linearGradient id="whHomeBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EEF2FF" />
          <stop offset="100%" stopColor="#C7D2FE" />
        </linearGradient>
      </defs>
      <path d="M5 16 L18 6 L31 16 L28 17 L18 9 L8 17 Z" fill={active ? "url(#whHomeRoof)" : "#94A3B8"} />
      <path d="M8 16 L18 8 L28 16 V28 C28 29.1 27.1 30 26 30 H10 C8.9 30 8 29.1 8 28 Z" fill={active ? "url(#whHomeBody)" : "#64748B"} />
      <rect x="15" y="21" width="6" height="9" rx="1.5" fill={active ? "#4338CA" : "#475569"} />
    </svg>
  </div>
);

// 2. 3D Dashboard & Invoices Icon
const Icon3DServer: React.FC<{ active: boolean; badgeCount?: number }> = ({ active, badgeCount = 0 }) => (
  <div className={`relative w-5.5 h-5.5 flex items-center justify-center transition-transform duration-200 ${active ? 'scale-105' : 'group-hover:scale-105'}`}>
    <svg viewBox="0 0 36 36" className="w-full h-full drop-shadow-[0_2px_4px_rgba(99,102,241,0.3)]" fill="none">
      <defs>
        <linearGradient id="srvGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#A5B4FC" />
          <stop offset="100%" stopColor="#4F46E5" />
        </linearGradient>
      </defs>
      <rect x="6" y="8" width="24" height="8" rx="2" fill={active ? "url(#srvGrad)" : "#64748B"} />
      <circle cx="10" cy="12" r="1.5" fill={active ? "#10B981" : "#94A3B8"} />
      <rect x="6" y="19" width="24" height="8" rx="2" fill={active ? "url(#srvGrad)" : "#64748B"} />
      <circle cx="10" cy="23" r="1.5" fill={active ? "#10B981" : "#94A3B8"} />
    </svg>
    {badgeCount > 0 && (
      <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] rounded-full bg-amber-500 text-white font-mono text-[9px] font-black flex items-center justify-center px-0.5 border border-white">
        {badgeCount}
      </span>
    )}
  </div>
);

// 3. 3D B2B Wholesale Icon
const Icon3DB2B: React.FC<{ active: boolean }> = ({ active }) => (
  <div className={`relative w-5.5 h-5.5 flex items-center justify-center transition-transform duration-200 ${active ? 'scale-105' : 'group-hover:scale-105'}`}>
    <svg viewBox="0 0 36 36" className="w-full h-full drop-shadow-[0_2px_4px_rgba(14,165,233,0.3)]" fill="none">
      <defs>
        <linearGradient id="truckGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
      </defs>
      <path d="M5 12 H21 V26 H5 Z" fill={active ? "url(#truckGrad)" : "#64748B"} rx="2" />
      <path d="M21 17 L28 17 L31 21 V26 H21 Z" fill={active ? "#0369A1" : "#475569"} />
      <circle cx="11" cy="26" r="2.5" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1" />
      <circle cx="25" cy="26" r="2.5" fill="#1E293B" stroke="#FFFFFF" strokeWidth="1" />
    </svg>
  </div>
);

// 4. 3D More Icon (3 bars)
const Icon3DMore: React.FC<{ active: boolean }> = ({ active }) => (
  <div className={`relative w-5.5 h-5.5 flex items-center justify-center transition-transform duration-200 ${active ? 'scale-105' : 'group-hover:scale-105'}`}>
    <svg viewBox="0 0 36 36" className="w-full h-full drop-shadow-[0_2px_4px_rgba(15,23,42,0.15)]" fill="none">
      <rect x="7" y="10" width="22" height="3.2" rx="1.6" fill={active ? "#4F46E5" : "#64748B"} />
      <rect x="7" y="16.4" width="22" height="3.2" rx="1.6" fill={active ? "#4F46E5" : "#64748B"} />
      <rect x="7" y="22.8" width="22" height="3.2" rx="1.6" fill={active ? "#4F46E5" : "#64748B"} />
    </svg>
  </div>
);

export const WarehouseBottomNav: React.FC<WarehouseBottomNavProps> = ({
  activeTab,
  onChangeTab,
  onOpenDrawer,
  pendingOrdersCount = 0,
}) => {
  return (
    <nav 
      className="fixed bottom-2 inset-x-0 w-[95%] max-w-[390px] mx-auto z-40 bg-white/95 backdrop-blur-xl border border-white/90 rounded-2xl shadow-[0_8px_24px_rgba(15,23,42,0.12),0_2px_6px_rgba(0,0,0,0.04)] px-1 py-1 transition-all"
      dir="rtl"
      aria-label="التنقل السفلي للمخزن"
    >
      <div className="grid grid-cols-4 items-center gap-0.5">
        
        {/* 1. الرئيسية */}
        <button
          type="button"
          onClick={() => onChangeTab('warehouse-home')}
          className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-xl transition-all duration-150 cursor-pointer group relative ${
            activeTab === 'warehouse-home' 
              ? 'bg-indigo-100/70 border border-indigo-200/90 text-indigo-950 font-black shadow-2xs' 
              : 'text-slate-500 hover:text-slate-800 font-semibold'
          }`}
        >
          <Icon3DHome active={activeTab === 'warehouse-home'} />
          <span className="text-[9.5px] tracking-tight mt-0.5 leading-none">
            الرئيسية
          </span>
        </button>

        {/* 2. لوحة التحكم */}
        <button
          type="button"
          onClick={() => onChangeTab('warehouse-portal')}
          className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-xl transition-all duration-150 cursor-pointer group relative ${
            activeTab === 'warehouse-portal' 
              ? 'bg-indigo-100/70 border border-indigo-200/90 text-indigo-950 font-black shadow-2xs' 
              : 'text-slate-500 hover:text-slate-800 font-semibold'
          }`}
        >
          <Icon3DServer active={activeTab === 'warehouse-portal'} badgeCount={pendingOrdersCount} />
          <span className="text-[9.5px] tracking-tight mt-0.5 leading-none">
            لوحة التحكم
          </span>
        </button>

        {/* 3. جملة المخازن B2B */}
        <button
          type="button"
          onClick={() => onChangeTab('warehouse-b2b')}
          className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-xl transition-all duration-150 cursor-pointer group relative ${
            activeTab === 'warehouse-b2b' 
              ? 'bg-sky-100/70 border border-sky-200/90 text-sky-950 font-black shadow-2xs' 
              : 'text-slate-500 hover:text-slate-800 font-semibold'
          }`}
        >
          <Icon3DB2B active={activeTab === 'warehouse-b2b'} />
          <span className="text-[9.5px] tracking-tight mt-0.5 leading-none">
            جملة المخازن
          </span>
        </button>

        {/* 4. المزيد (الحساب والخروج) */}
        <button
          type="button"
          onClick={onOpenDrawer}
          className="flex flex-col items-center justify-center py-1 px-0.5 rounded-xl transition-all duration-150 cursor-pointer group relative text-slate-500 hover:text-indigo-700 font-semibold hover:bg-indigo-50/70"
          title="المزيد والحساب"
        >
          <Icon3DMore active={false} />
          <span className="text-[9.5px] tracking-tight mt-0.5 leading-none">
            المزيد
          </span>
        </button>

      </div>
    </nav>
  );
};
