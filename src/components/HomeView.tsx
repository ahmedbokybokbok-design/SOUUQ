import React from 'react';
import { 
  Building2, 
  Flame, 
  Sparkles, 
  ShieldCheck, 
  Percent, 
  ChevronLeft,
  Truck,
  PlusCircle,
  PackageCheck,
  CheckCircle2,
  TrendingUp,
  Store,
  Layers
} from 'lucide-react';
import { Pharmacy, ProductCategory } from '../types';
import { AppLogo } from './AppLogo';

interface HomeViewProps {
  currentPharmacy?: Pharmacy;
  onGoToMarket: (category?: ProductCategory) => void;
  onGoToWarehouseMarket?: () => void;
  onGoToCosmetics?: () => void;
  onOpenAddOffer?: () => void;
  onGoToMyOffers?: () => void;
  onGoToMyOrders?: () => void;
  onOpenCart?: () => void;
  cartCount?: number;
}

export const HomeView: React.FC<HomeViewProps> = ({
  currentPharmacy,
  onGoToMarket,
  onGoToWarehouseMarket,
  onGoToCosmetics,
  onOpenAddOffer,
}) => {
  return (
    <div className="space-y-4 sm:space-y-6 pb-28 md:pb-16 max-w-5xl mx-auto px-1 sm:px-2 select-none" dir="rtl">
      
      {/* 1. Header Welcome Bar: Logo + Pharmacist Identity */}
      <div className="flex items-center justify-between py-2 px-3 sm:px-4 bg-white/85 backdrop-blur-md rounded-2xl sm:rounded-3xl border border-white/90 shadow-2xs">
        <div className="flex items-center gap-2">
          <AppLogo size="sm" subtitle="سوق الصيدليات والمخازن" />
        </div>

        <div className="flex items-center gap-2.5">
          <div className="text-left hidden sm:block">
            <div className="text-[10px] text-slate-400 font-bold leading-none">مرحباً بك دكتور</div>
            <div className="text-xs sm:text-sm font-black text-slate-900 truncate max-w-[200px]">
              {currentPharmacy ? (currentPharmacy.ownerName || currentPharmacy.name) : 'صيدلي معتمد'}
            </div>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-purple-50 text-purple-900 border border-purple-200/80 text-[11px] font-bold">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="truncate max-w-[140px] sm:max-w-none">
              {currentPharmacy?.name || 'صيدلية مرخصة'}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Welcome Headline */}
      <div className="text-center pt-2 sm:pt-4 px-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/80 border border-purple-100 text-[11px] font-black text-purple-800 shadow-2xs mb-2">
          <Sparkles className="w-3.5 h-3.5 text-purple-600" />
          <span>منصة الربط الصيدلي الموحدة</span>
        </div>
        <h1 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tight">
          ماذا تريد أن تطلب اليوم لـصيدليتك؟
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto mt-1 font-medium">
          اختر وجهتك للشراء أو التوريد بأفضل الأسعار وأعلى نسب التوفير
        </p>
      </div>

      {/* 3. The 3 Magnificent Hero Choice Cards (اطلب من صيدليه - اطلب من مخزن - شوف احسن العروض) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
        
        {/* Choice 1: اطلب من صيدليه */}
        <div
          onClick={() => onGoToMarket()}
          className="group relative p-4 sm:p-5 rounded-3xl card-3d border-t-4 border-t-purple-600 cursor-pointer transition-all duration-200 hover:-translate-y-1.5 hover:shadow-xl flex flex-col justify-between overflow-hidden bg-gradient-to-b from-white via-white to-purple-50/50"
        >
          {/* Ambient Glow */}
          <div className="absolute -top-12 -left-12 w-32 h-32 bg-purple-500/10 rounded-full blur-2xl pointer-events-none group-hover:bg-purple-500/25 transition-all" />

          <div>
            {/* Top Badge & 3D Pill Icon */}
            <div className="flex items-center justify-between mb-3.5">
              <span className="text-[10.5px] font-black bg-gradient-to-r from-purple-600 to-indigo-600 text-white px-2.5 py-1 rounded-xl shadow-xs flex items-center gap-1">
                <Store className="w-3 h-3" />
                <span>سوق الرواكد P2P</span>
              </span>

              {/* 3D Capsule Pill Icon */}
              <div className="w-13 h-13 rounded-2xl bg-gradient-to-b from-purple-100 to-purple-200/60 border border-purple-300/80 flex items-center justify-center shadow-md group-hover:scale-110 transition-transform duration-300">
                <svg viewBox="0 0 36 36" className="w-9 h-9 drop-shadow-sm" fill="none">
                  <defs>
                    <radialGradient id="cardPillPurple" cx="30%" cy="30%" r="70%">
                      <stop offset="0%" stopColor="#D8B4FE" />
                      <stop offset="60%" stopColor="#9333EA" />
                      <stop offset="100%" stopColor="#581C87" />
                    </radialGradient>
                    <radialGradient id="cardPillSky" cx="30%" cy="30%" r="70%">
                      <stop offset="0%" stopColor="#7DD3FC" />
                      <stop offset="60%" stopColor="#0284C7" />
                      <stop offset="100%" stopColor="#0369A1" />
                    </radialGradient>
                  </defs>
                  <g transform="rotate(-35 18 18)">
                    <path d="M7 13 C7 9.686 9.686 7 13 7 L18 7 L18 29 L13 29 C9.686 29 7 26.314 7 23 Z" fill="url(#cardPillPurple)" />
                    <path d="M18 7 L23 7 C26.314 7 29 9.686 29 13 L29 23 C29 26.314 26.314 29 23 29 L18 29 Z" fill="url(#cardPillSky)" />
                    <line x1="18" y1="7" x2="18" y2="29" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="1" />
                    <circle cx="18" cy="18" r="4" fill="#FFFFFF" />
                    <path d="M18 15.5 V20.5 M15.5 18 H20.5" stroke="#7E22CE" strokeWidth="1.5" strokeLinecap="round" />
                  </g>
                </svg>
              </div>
            </div>

            {/* Typography */}
            <h2 className="text-lg sm:text-xl font-black text-slate-900 group-hover:text-purple-700 transition-colors">
              اطلب من صيدلية
            </h2>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed font-medium">
              اشتري واستبدل نواقصك ورواكدك من الصيدليات المجاورة بخصومات تصل إلى <span className="text-purple-700 font-black font-mono">70%</span> وبدون حد أدنى للطلب.
            </p>

            {/* Feature Pills */}
            <div className="flex flex-wrap gap-1.5 mt-3">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-purple-100/80 text-purple-800">
                بدون حد أدنى
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-purple-100/80 text-purple-800">
                تبادل رواكد فوري
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-purple-100/80 text-purple-800">
                خصم حتى 70%
              </span>
            </div>
          </div>

          {/* Action Footer */}
          <div className="mt-4 pt-3 border-t border-purple-100/80 flex items-center justify-between">
            <span className="text-[11px] font-mono font-bold text-slate-500">
              تبادل بين الزملاء
            </span>
            <button
              type="button"
              className="btn-3d-purple px-4 py-2 rounded-xl text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-sm group-hover:shadow-md transition-all"
            >
              <span>دخول سوق الصيدليات</span>
              <ChevronLeft className="w-3.5 h-3.5 stroke-[3] group-hover:-translate-x-1 transition-transform" />
            </button>
          </div>
        </div>

        {/* Choice 2: اطلب من مخزن */}
        <div
          onClick={() => onGoToWarehouseMarket ? onGoToWarehouseMarket() : null}
          className="group relative p-4 sm:p-5 rounded-3xl card-3d border-t-4 border-t-sky-500 cursor-pointer transition-all duration-200 hover:-translate-y-1.5 hover:shadow-xl flex flex-col justify-between overflow-hidden bg-gradient-to-b from-white via-white to-sky-50/50"
        >
          {/* Ambient Glow */}
          <div className="absolute -top-12 -left-12 w-32 h-32 bg-sky-500/10 rounded-full blur-2xl pointer-events-none group-hover:bg-sky-500/25 transition-all" />

          <div>
            {/* Top Badge & 3D Warehouse Icon */}
            <div className="flex items-center justify-between mb-3.5">
              <span className="text-[10.5px] font-black bg-gradient-to-r from-sky-600 to-indigo-600 text-white px-2.5 py-1 rounded-xl shadow-xs flex items-center gap-1">
                <Layers className="w-3 h-3" />
                <span>كبار الموردين والمستودعات</span>
              </span>

              {/* 3D Warehouse Building Icon */}
              <div className="w-13 h-13 rounded-2xl bg-gradient-to-b from-sky-100 to-sky-200/60 border border-sky-300/80 flex items-center justify-center shadow-md group-hover:scale-110 transition-transform duration-300">
                <svg viewBox="0 0 36 36" className="w-9 h-9 drop-shadow-sm" fill="none">
                  <defs>
                    <linearGradient id="cardWhRoof" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#38BDF8" />
                      <stop offset="100%" stopColor="#0284C7" />
                    </linearGradient>
                    <linearGradient id="cardWhBody" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#F0F9FF" />
                      <stop offset="100%" stopColor="#BAE6FD" />
                    </linearGradient>
                  </defs>
                  <path d="M4 14 L18 7 L32 14 V29 C32 30.1 31.1 31 30 31 H6 C4.9 31 4 30.1 4 29 Z" fill="url(#cardWhBody)" />
                  <path d="M2 14 L18 6 L34 14 L18 10 Z" fill="url(#cardWhRoof)" />
                  <rect x="8" y="17" width="5" height="5" rx="1" fill="#0284C7" fillOpacity="0.4" />
                  <rect x="23" y="17" width="5" height="5" rx="1" fill="#0284C7" fillOpacity="0.4" />
                  <rect x="14" y="21" width="8" height="10" rx="1.5" fill="#0369A1" />
                  <line x1="18" y1="21" x2="18" y2="31" stroke="#FFFFFF" strokeOpacity="0.6" strokeWidth="1" />
                </svg>
              </div>
            </div>

            {/* Typography */}
            <h2 className="text-lg sm:text-xl font-black text-slate-900 group-hover:text-sky-700 transition-colors">
              اطلب من مخزن
            </h2>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed font-medium">
              قارن أسعار كبرى شركات التوزيع (ابن سينا، المتحدة، فارما أوفرسيز) واطلب بضغطة زر مع فواتير ضريبية إلكترونية معتمدة.
            </p>

            {/* Feature Pills */}
            <div className="flex flex-wrap gap-1.5 mt-3">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-sky-100/80 text-sky-800">
                مقارنة أسعار لحظية
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-sky-100/80 text-sky-800">
                فواتير إلكترونية معتمدة
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-sky-100/80 text-sky-800">
                ربط إلكتروني مباشر
              </span>
            </div>
          </div>

          {/* Action Footer */}
          <div className="mt-4 pt-3 border-t border-sky-100/80 flex items-center justify-between">
            <span className="text-[11px] font-mono font-bold text-slate-500">
              توزيع رسمي معتمد
            </span>
            <button
              type="button"
              className="btn-3d-rose px-4 py-2 rounded-xl text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-sm group-hover:shadow-md transition-all"
            >
              <span>مقارنة المخازن</span>
              <ChevronLeft className="w-3.5 h-3.5 stroke-[3] group-hover:-translate-x-1 transition-transform" />
            </button>
          </div>
        </div>

        {/* Choice 3: شوف احسن العروض */}
        <div
          onClick={() => onGoToMarket('deals')}
          className="group relative p-4 sm:p-5 rounded-3xl card-3d border-t-4 border-t-amber-500 cursor-pointer transition-all duration-200 hover:-translate-y-1.5 hover:shadow-xl flex flex-col justify-between overflow-hidden bg-gradient-to-b from-white via-white to-amber-50/50"
        >
          {/* Ambient Glow */}
          <div className="absolute -top-12 -left-12 w-32 h-32 bg-amber-500/10 rounded-full blur-2xl pointer-events-none group-hover:bg-amber-500/25 transition-all" />

          <div>
            {/* Top Badge & 3D Flame Icon */}
            <div className="flex items-center justify-between mb-3.5">
              <span className="text-[10.5px] font-black bg-gradient-to-r from-amber-500 to-rose-500 text-white px-2.5 py-1 rounded-xl shadow-xs flex items-center gap-1">
                <Flame className="w-3 h-3 text-yellow-200 fill-yellow-200" />
                <span>أقوى الخصومات والتوفير</span>
              </span>

              {/* 3D Flame / Discount Icon */}
              <div className="w-13 h-13 rounded-2xl bg-gradient-to-b from-amber-100 to-amber-200/60 border border-amber-300/80 flex items-center justify-center shadow-md group-hover:scale-110 transition-transform duration-300">
                <svg viewBox="0 0 36 36" className="w-9 h-9 drop-shadow-sm" fill="none">
                  <defs>
                    <linearGradient id="cardFlameGrad" x1="0" y1="1" x2="0" y2="0">
                      <stop offset="0%" stopColor="#EA580C" />
                      <stop offset="50%" stopColor="#F97316" />
                      <stop offset="100%" stopColor="#FBBF24" />
                    </linearGradient>
                    <radialGradient id="cardStarGlow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#FFFFFF" />
                      <stop offset="100%" stopColor="#FDE68A" />
                    </radialGradient>
                  </defs>
                  <path d="M18 5 C14 11 10 16 10 22 C10 27.5 13.5 31 18 31 C22.5 31 26 27.5 26 22 C26 15 22 10 18 5 Z" fill="url(#cardFlameGrad)" />
                  <path d="M18 13 C16 17 14 20 14 23 C14 26 15.8 28 18 28 C20.2 28 22 26 22 23 C22 19 20 16 18 13 Z" fill="url(#cardStarGlow)" />
                  <circle cx="28" cy="11" r="2" fill="#F59E0B" />
                  <circle cx="8" cy="15" r="1.5" fill="#EF4444" />
                </svg>
              </div>
            </div>

            {/* Typography */}
            <h2 className="text-lg sm:text-xl font-black text-slate-900 group-hover:text-amber-700 transition-colors">
              شوف أحسن العروض
            </h2>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed font-medium">
              تصفح فوراً الصفقات الحصرية والأدوية ذات أعلى نسب خصم وتوفير فوري لصيدليتك من جميع المصادر.
            </p>

            {/* Feature Pills */}
            <div className="flex flex-wrap gap-1.5 mt-3">
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-100/80 text-amber-900">
                خصومات تفوق 50%
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-100/80 text-amber-900">
                صفقات اليوم
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-amber-100/80 text-amber-900">
                توفير فوري
              </span>
            </div>
          </div>

          {/* Action Footer */}
          <div className="mt-4 pt-3 border-t border-amber-100/80 flex items-center justify-between">
            <span className="text-[11px] font-mono font-bold text-amber-700">
              أعلى التخفيضات
            </span>
            <button
              type="button"
              className="btn-3d-emerald px-4 py-2 rounded-xl text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-sm group-hover:shadow-md transition-all"
            >
              <span>أقوى الصفقات</span>
              <ChevronLeft className="w-3.5 h-3.5 stroke-[3] group-hover:-translate-x-1 transition-transform" />
            </button>
          </div>
        </div>

      </div>

      {/* 4. عاوز تشتري كوزماتكس ومستحضرات تجميل؟ */}
      {onGoToCosmetics && (
        <div 
          onClick={onGoToCosmetics}
          className="group relative p-4 sm:p-5 rounded-3xl bg-gradient-to-l from-rose-950 via-purple-950 to-slate-950 text-white shadow-lg border border-rose-900/50 cursor-pointer overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-xl"
        >
          <div className="absolute top-0 right-0 w-72 h-72 bg-rose-500/15 rounded-full blur-3xl pointer-events-none group-hover:bg-rose-500/25 transition-all" />
          
          <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 text-center sm:text-right">
              <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-rose-500 to-pink-500 text-white flex items-center justify-center shrink-0 shadow-md group-hover:scale-105 transition-transform">
                <Sparkles className="w-7 h-7" />
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[10.5px] font-black mb-1 border border-rose-400/30">
                  <span>جديد وحصري • توريد الإدارة</span>
                </div>
                <h3 className="text-base sm:text-lg font-black text-white">
                  عاوز تشتري كوزماتكس ومستحضرات تجميل؟ 💄✨
                </h3>
                <p className="text-xs text-rose-200/80 mt-0.5 max-w-lg leading-relaxed">
                  مستحضرات عناية وتجميل أصلية 100% (لاروش، سيرافي، بيوديرما، فيشي) بأسعار الجملة المباشرة وتوصيل فوري من إدارة المنصة.
                </p>
              </div>
            </div>

            <button
              type="button"
              className="btn-3d-rose px-5 py-2.5 rounded-2xl text-white text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer shadow-md shrink-0 group-hover:shadow-lg transition-all"
            >
              <span>دخول سوق الكوزماتكس</span>
              <ChevronLeft className="w-4 h-4 stroke-[3] group-hover:-translate-x-1 transition-transform" />
            </button>
          </div>
        </div>
      )}

      {/* 5. Trust Pillars & Pharmacist Features Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
        
        <div className="bg-white/80 backdrop-blur-sm p-3.5 rounded-2xl border border-white/80 shadow-2xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 border border-purple-200/60 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-black text-slate-900">صيدليات ومخازن موثقة</div>
            <div className="text-[11px] text-slate-500 font-medium mt-0.5">ترخيص وزارة الصحة ونقابة الصيادلة</div>
          </div>
        </div>

        <div className="bg-white/80 backdrop-blur-sm p-3.5 rounded-2xl border border-white/80 shadow-2xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-700 border border-sky-200/60 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-black text-slate-900">شحن مباشر حتى الصيدلية</div>
            <div className="text-[11px] text-slate-500 font-medium mt-0.5">تتبع فوري ومطابقة الصلاحيات</div>
          </div>
        </div>

        <div className="bg-white/80 backdrop-blur-sm p-3.5 rounded-2xl border border-white/80 shadow-2xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/60 flex items-center justify-center shrink-0">
            <Percent className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-black text-slate-900">توفير وأرباح مضاعفة</div>
            <div className="text-[11px] text-slate-500 font-medium mt-0.5">تسييل الرواكد وشراء النواقص بأقل سعر</div>
          </div>
        </div>

      </div>

      {/* 5. Quick Add Offer Action for Pharmacist */}
      {onOpenAddOffer && (
        <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 rounded-3xl p-4 sm:p-5 text-white shadow-lg flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 text-center sm:text-right">
            <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-purple-300 shrink-0">
              <PlusCircle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black">
                عندك رواكد أو نواقص عاوز تبيعها لصيدليات تانية؟
              </h3>
              <p className="text-xs text-purple-200/80 mt-0.5">
                اعرض أصنافك بضغطة زر وسيتم إشعار الصيدليات المجاورة فوراً
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAddOffer}
            className="btn-3d-purple px-5 py-2.5 rounded-2xl text-white text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer shadow-md shrink-0 w-full sm:w-auto justify-center"
          >
            <PlusCircle className="w-4 h-4" />
            <span>إضافة عرض جديد الآن</span>
          </button>
        </div>
      )}

    </div>
  );
};
