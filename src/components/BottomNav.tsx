import React from 'react';
import { ActiveTab } from '../types';

interface BottomNavProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  onOpenCart: () => void;
  onOpenDrawer: () => void;
  cartCount: number;
  ordersCount: number;
  userRole?: string;
}

// 1. 3D Home Icon (الرئيسية)
const Icon3DHome: React.FC<{ active: boolean }> = ({ active }) => (
  <div className={`relative w-5.5 h-5.5 sm:w-6 sm:h-6 flex items-center justify-center transition-transform duration-200 ${active ? 'scale-105' : 'group-hover:scale-105'}`}>
    <svg viewBox="0 0 36 36" className="w-full h-full drop-shadow-[0_2px_4px_rgba(147,51,234,0.3)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="homeRoof3D" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#C084FC" />
          <stop offset="100%" stopColor="#7E22CE" />
        </linearGradient>
        <linearGradient id="homeBody3D" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F3E8FF" />
          <stop offset="100%" stopColor="#D8B4FE" />
        </linearGradient>
      </defs>
      <path d="M5 16 L18 6 L31 16 L28 17 L18 9 L8 17 Z" fill={active ? "url(#homeRoof3D)" : "#94A3B8"} />
      <path d="M8 16 L18 8 L28 16 V28 C28 29.1 27.1 30 26 30 H10 C8.9 30 8 29.1 8 28 Z" fill={active ? "url(#homeBody3D)" : "#64748B"} />
      <rect x="15" y="21" width="6" height="9" rx="1.5" fill={active ? "#7E22CE" : "#475569"} />
      <path d="M18 13 V17 M16 15 H20" stroke={active ? "#7E22CE" : "#FFFFFF"} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  </div>
);

// 2. 3D Pharmacy Market Icon (أصناف الصيدليات - كبسولة دوائية)
const Icon3DPharmacy: React.FC<{ active: boolean }> = ({ active }) => (
  <div className={`relative w-5.5 h-5.5 sm:w-6 sm:h-6 flex items-center justify-center transition-transform duration-200 ${active ? 'scale-105' : 'group-hover:scale-105'}`}>
    <svg viewBox="0 0 36 36" className="w-full h-full drop-shadow-[0_2px_4px_rgba(147,51,234,0.3)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="pharmGlow3D" cx="30%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#D8B4FE" />
          <stop offset="60%" stopColor="#9333EA" />
          <stop offset="100%" stopColor="#581C87" />
        </radialGradient>
        <radialGradient id="pharmTeal3D" cx="30%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#7DD3FC" />
          <stop offset="60%" stopColor="#0284C7" />
          <stop offset="100%" stopColor="#0369A1" />
        </radialGradient>
        <linearGradient id="pillGloss3D" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.05" />
        </linearGradient>
      </defs>
      <g transform="rotate(-35 18 18)">
        <path d="M7 13 C7 9.686 9.686 7 13 7 L18 7 L18 29 L13 29 C9.686 29 7 26.314 7 23 Z" fill={active ? "url(#pharmGlow3D)" : "#94A3B8"} />
        <path d="M18 7 L23 7 C26.314 7 29 9.686 29 13 L29 23 C29 26.314 26.314 29 23 29 L18 29 Z" fill={active ? "url(#pharmTeal3D)" : "#64748B"} />
        <line x1="18" y1="7" x2="18" y2="29" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1" />
        <path d="M10 9 C11.5 8 15 8 26 8" stroke="url(#pillGloss3D)" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="18" cy="18" r="4.2" fill="#FFFFFF" />
        <path d="M18 15.5 V20.5 M15.5 18 H20.5" stroke={active ? "#7E22CE" : "#64748B"} strokeWidth="1.6" strokeLinecap="round" />
      </g>
    </svg>
  </div>
);

// 3. 3D Warehouse Icon (المخازن والموردين)
const Icon3DWarehouse: React.FC<{ active: boolean }> = ({ active }) => (
  <div className={`relative w-5.5 h-5.5 sm:w-6 sm:h-6 flex items-center justify-center transition-transform duration-200 ${active ? 'scale-105' : 'group-hover:scale-105'}`}>
    <svg viewBox="0 0 36 36" className="w-full h-full drop-shadow-[0_2px_4px_rgba(2,132,199,0.3)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="whRoof3D" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
        <linearGradient id="whBody3D" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id="whDoor3D" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
      </defs>
      <rect x="5" y="13" width="26" height="16" rx="3.5" fill={active ? "url(#whBody3D)" : "#64748B"} />
      <path d="M3 13 C3 10.5 7 7 18 7 C29 7 33 10.5 33 13 L31 15 L5 15 Z" fill={active ? "url(#whRoof3D)" : "#94A3B8"} />
      <path d="M7 10 C12 8 24 8 29 10" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="12" y="17" width="12" height="12" rx="1.5" fill={active ? "url(#whDoor3D)" : "#475569"} />
      <line x1="12" y1="20" x2="24" y2="20" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1" />
      <line x1="12" y1="23" x2="24" y2="23" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1" />
      <line x1="12" y1="26" x2="24" y2="26" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1" />
      <circle cx="18" cy="6" r="2.2" fill="#10B981" />
    </svg>
  </div>
);

// 3.5 3D Cosmetics Icon (الكوزماتيك ومستحضرات التجميل)
const Icon3DCosmetics: React.FC<{ active: boolean }> = ({ active }) => (
  <div className={`relative w-5.5 h-5.5 sm:w-6 sm:h-6 flex items-center justify-center transition-transform duration-200 ${active ? 'scale-105' : 'group-hover:scale-105'}`}>
    <svg viewBox="0 0 36 36" className="w-full h-full drop-shadow-[0_2px_4px_rgba(244,63,94,0.35)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="cosmBottleGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="50%" stopColor="#F43F5E" />
          <stop offset="100%" stopColor="#E11D48" />
        </linearGradient>
        <linearGradient id="cosmCapGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <rect x="8" y="14" width="20" height="17" rx="4" fill={active ? "url(#cosmBottleGrad)" : "#64748B"} />
      <rect x="14" y="10" width="8" height="4" rx="1" fill={active ? "url(#cosmCapGrad)" : "#94A3B8"} />
      <rect x="15.5" y="7" width="5" height="3" rx="1" fill={active ? "url(#cosmCapGrad)" : "#475569"} />
      <path d="M11 16 L11 27" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M25 7 L26 9.5 L28.5 10.5 L26 11.5 L25 14 L24 11.5 L21.5 10.5 L24 9.5 Z" fill={active ? "#FACC15" : "#CBD5E1"} />
      <circle cx="18" cy="22.5" r="3" fill="#FFFFFF" fillOpacity="0.3" />
    </svg>
  </div>
);

// 4. 3D Cart Icon (عربة التسوق)
const Icon3DCart: React.FC<{ active: boolean; cartCount: number }> = ({ active, cartCount }) => (
  <div className={`relative w-5.5 h-5.5 sm:w-6 sm:h-6 flex items-center justify-center transition-transform duration-200 ${active ? 'scale-105' : 'group-hover:scale-105'}`}>
    <svg viewBox="0 0 36 36" className="w-full h-full drop-shadow-[0_2px_4px_rgba(225,29,72,0.3)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="cart3DGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FB7185" />
          <stop offset="60%" stopColor="#E11D48" />
          <stop offset="100%" stopColor="#BE123C" />
        </linearGradient>
        <radialGradient id="cartWheel3D" cx="30%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#64748B" />
          <stop offset="100%" stopColor="#0F172A" />
        </radialGradient>
      </defs>
      <path d="M6 8 H10 L14 23 H28 L31 11 H11" stroke={active ? "url(#cart3DGrad)" : "#64748B"} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill={active ? "rgba(244,63,94,0.15)" : "none"} />
      <circle cx="16" cy="28" r="2.5" fill="url(#cartWheel3D)" />
      <circle cx="26" cy="28" r="2.5" fill="url(#cartWheel3D)" />
    </svg>
    {cartCount > 0 && (
      <span className="absolute -top-1.5 -right-1.5 bg-gradient-to-r from-rose-500 to-rose-600 text-white text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center shadow-xs border border-white">
        {cartCount}
      </span>
    )}
  </div>
);

// 5. 3D More (3 Bars) Icon (المزيد - الحساب والتنقلات)
const Icon3DMore: React.FC<{ active: boolean }> = ({ active }) => (
  <div className={`relative w-5.5 h-5.5 sm:w-6 sm:h-6 flex items-center justify-center transition-transform duration-200 ${active ? 'scale-105' : 'group-hover:scale-105'}`}>
    <svg viewBox="0 0 36 36" className="w-full h-full drop-shadow-[0_2px_4px_rgba(79,70,229,0.25)]" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="barGrad1" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
        <linearGradient id="barGrad2" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#3B82F6" />
        </linearGradient>
        <linearGradient id="barGrad3" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#06B6D4" />
        </linearGradient>
      </defs>
      <rect x="7" y="9" width="22" height="3.8" rx="1.9" fill={active ? "url(#barGrad1)" : "#64748B"} />
      <rect x="7" y="16" width="22" height="3.8" rx="1.9" fill={active ? "url(#barGrad2)" : "#64748B"} />
      <rect x="7" y="23" width="22" height="3.8" rx="1.9" fill={active ? "url(#barGrad3)" : "#64748B"} />
      <line x1="9" y1="10.5" x2="25" y2="10.5" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="1" strokeLinecap="round" />
    </svg>
  </div>
);

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onChangeTab,
  onOpenCart,
  onOpenDrawer,
  cartCount,
  userRole,
}) => {
  // Warehouse users only see the warehouse dashboard
  if (userRole === 'warehouse') {
    return null;
  }

  return (
    <nav 
      className="fixed bottom-2 inset-x-0 w-[96%] max-w-[430px] mx-auto z-40 bg-white/95 backdrop-blur-md border border-white/90 rounded-2xl shadow-[0_8px_24px_rgba(15,23,42,0.12),0_2px_6px_rgba(0,0,0,0.04)] px-1 py-1 transition-all will-change-transform"
      dir="rtl"
      aria-label="التنقل السفلي الرئيسي"
    >
      <div className="grid grid-cols-6 items-center gap-0.5">
        
        {/* 1. الرئيسية */}
        <button
          type="button"
          onClick={() => onChangeTab('home')}
          className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-xl transition-all duration-150 cursor-pointer group relative ${
            activeTab === 'home' 
              ? 'bg-purple-100/70 border border-purple-200/90 text-purple-950 font-black shadow-2xs' 
              : 'text-slate-500 hover:text-slate-800 font-semibold'
          }`}
        >
          <Icon3DHome active={activeTab === 'home'} />
          <span className="text-[9px] tracking-tight mt-0.5 leading-none">
            الرئيسية
          </span>
        </button>

        {/* 2. سوق الصيدليات */}
        <button
          type="button"
          onClick={() => onChangeTab('market')}
          className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-xl transition-all duration-150 cursor-pointer group relative ${
            activeTab === 'market' 
              ? 'bg-purple-100/70 border border-purple-200/90 text-purple-950 font-black shadow-2xs' 
              : 'text-slate-500 hover:text-slate-800 font-semibold'
          }`}
        >
          <Icon3DPharmacy active={activeTab === 'market'} />
          <span className="text-[9px] tracking-tight mt-0.5 leading-none">
            الصيدليات
          </span>
        </button>

        {/* 3. المخازن والموردين */}
        <button
          type="button"
          onClick={() => onChangeTab('warehouse-market')}
          className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-xl transition-all duration-150 cursor-pointer group relative ${
            activeTab === 'warehouse-market' 
              ? 'bg-sky-100/70 border border-sky-200/90 text-sky-950 font-black shadow-2xs' 
              : 'text-slate-500 hover:text-slate-800 font-semibold'
          }`}
        >
          <Icon3DWarehouse active={activeTab === 'warehouse-market'} />
          <span className="text-[9px] tracking-tight mt-0.5 leading-none">
            المخازن
          </span>
        </button>

        {/* 4. كوزماتيك وتجميل */}
        <button
          type="button"
          onClick={() => onChangeTab('cosmetics')}
          className={`flex flex-col items-center justify-center py-1 px-0.5 rounded-xl transition-all duration-150 cursor-pointer group relative ${
            activeTab === 'cosmetics' 
              ? 'bg-rose-100/70 border border-rose-200/90 text-rose-950 font-black shadow-2xs' 
              : 'text-slate-500 hover:text-rose-700 font-semibold'
          }`}
        >
          <Icon3DCosmetics active={activeTab === 'cosmetics'} />
          <span className="text-[9px] tracking-tight mt-0.5 leading-none">
            كوزماتيك
          </span>
        </button>

        {/* 5. عربة التسوق */}
        <button
          type="button"
          onClick={onOpenCart}
          className="flex flex-col items-center justify-center py-1 px-0.5 rounded-xl transition-all duration-150 cursor-pointer group relative text-slate-500 hover:text-rose-700 font-semibold hover:bg-rose-50/70"
          title="عربة التسوق"
        >
          <Icon3DCart active={cartCount > 0} cartCount={cartCount} />
          <span className="text-[9px] tracking-tight mt-0.5 leading-none">
            السلة
          </span>
        </button>

        {/* 5. شروط المزيد (الحساب والتنقلات) */}
        <button
          type="button"
          onClick={onOpenDrawer}
          className="flex flex-col items-center justify-center py-1 px-0.5 rounded-xl transition-all duration-150 cursor-pointer group relative text-slate-500 hover:text-indigo-700 font-semibold hover:bg-indigo-50/70"
          title="المزيد والحساب"
        >
          <Icon3DMore active={false} />
          <span className="text-[9px] tracking-tight mt-0.5 leading-none">
            المزيد
          </span>
        </button>

      </div>
    </nav>
  );
};
