import React, { useState } from 'react';
import { 
  Building2, 
  ShoppingCart, 
  ShieldCheck, 
  ChevronDown,
  Pill,
  Plus,
  LogOut,
  LogIn,
  Menu,
  MonitorDown,
  Server,
  Store,
  Layers,
  User as UserIcon
} from 'lucide-react';
import { User, Pharmacy, ActiveTab } from '../types';
import { AppLogo } from './AppLogo';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface HeaderProps {
  currentUser?: User;
  currentPharmacy?: Pharmacy;
  cartCount: number;
  activeTab?: ActiveTab;
  onOpenCart: () => void;
  onOpenAddOffer: () => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onLogout: () => void;
  isAdminView: boolean;
  onToggleAdminView: () => void;
  onOpenNavDrawer: () => void;
  onOpenInstallModal: () => void;
  onSelectTab?: (tab: ActiveTab) => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  currentPharmacy,
  cartCount,
  activeTab = 'market',
  onOpenCart,
  onOpenAddOffer,
  onOpenAuth,
  onLogout,
  isAdminView,
  onToggleAdminView,
  onOpenNavDrawer,
  onOpenInstallModal,
  onSelectTab,
}) => {
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const isAdmin = currentUser?.role === 'admin';
  const isWarehouse = currentUser?.role === 'warehouse';
  const { hasNativePrompt, install } = usePWAInstall();

  const handleInstallClick = async () => {
    if (hasNativePrompt) {
      const ok = await install();
      if (ok) return;
    }
    onOpenInstallModal();
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-100 shadow-[0_2px_12px_rgba(0,0,0,0.02)] w-full">
      <div className="max-w-6xl mx-auto px-2 sm:px-6 py-2 sm:py-2.5">
        <div className="flex items-center justify-between gap-1.5 sm:gap-2">
          
          {/* Right side: 3-bars hamburger menu + Brand Logo */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenNavDrawer}
              className="btn-3d-glass p-2 rounded-xl text-slate-700 hover:text-purple-700 flex items-center justify-center cursor-pointer group"
              title="قائمة التنقلات الرئيسية"
              aria-label="فتح قائمة التنقلات"
            >
              <Menu className="w-4 h-4 sm:w-5 sm:h-5 group-hover:scale-105 transition-transform" />
            </button>

            {/* Brand Logo */}
            <div 
              className="cursor-pointer shrink-0" 
              onClick={() => {
                if (isAdminView && !isAdmin) {
                  onToggleAdminView();
                }
                if (onSelectTab) {
                  onSelectTab(isWarehouse ? 'warehouse-portal' : 'home');
                }
              }}
            >
              <AppLogo size="sm" subtitle="سوق الصيدليات والمخازن" className="sm:hidden" />
              <AppLogo size="md" subtitle="سوق الصيدليات والمخازن" className="hidden sm:flex" />
            </div>
          </div>

          {/* Desktop Center Navigation Links */}
          <div className="hidden lg:flex items-center gap-1 bg-slate-50/80 p-1 rounded-2xl border border-slate-200/60 text-xs">
            {isWarehouse ? (
              <div className="px-3.5 py-1.5 rounded-xl font-black bg-slate-900 text-white shadow-xs flex items-center gap-2">
                <Server className="w-4 h-4 text-teal-400" />
                <span>لوحة تحكم المخزن (Desktop Bridge)</span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onSelectTab && onSelectTab('market')}
                  className={`px-3 py-1.5 rounded-xl font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'market' && !isAdminView ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:text-purple-900'
                  }`}
                >
                  <Store className={`w-3.5 h-3.5 ${activeTab === 'market' && !isAdminView ? 'text-white' : 'text-purple-600'}`} />
                  <span>أصناف الصيدليات</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectTab && onSelectTab('warehouse-market')}
                  className={`px-3 py-1.5 rounded-xl font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    activeTab === 'warehouse-market' && !isAdminView ? 'bg-sky-600 text-white shadow-xs' : 'text-slate-700 hover:text-sky-900'
                  }`}
                >
                  <Building2 className={`w-3.5 h-3.5 ${activeTab === 'warehouse-market' && !isAdminView ? 'text-white' : 'text-sky-600'}`} />
                  <span>المخازن</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse" />
                </button>

                <button
                  type="button"
                  onClick={() => onSelectTab && onSelectTab('my-offers')}
                  className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
                    activeTab === 'my-offers' && !isAdminView ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  مبيعاتي
                </button>

                <button
                  type="button"
                  onClick={() => onSelectTab && onSelectTab('my-orders')}
                  className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer ${
                    activeTab === 'my-orders' && !isAdminView ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  مشترياتي
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => onSelectTab && onSelectTab('warehouse-portal')}
                    className={`px-3 py-1.5 rounded-xl font-bold transition-all flex items-center gap-1 cursor-pointer ${
                      activeTab === 'warehouse-portal' && !isAdminView ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-800 hover:bg-white/60'
                    }`}
                  >
                    <Server className="w-3.5 h-3.5 text-teal-400" />
                    <span>لوحة تحكم المخازن (Desktop Bridge)</span>
                  </button>
                )}
              </>
            )}
          </div>

          {/* Left Actions (Buttons & Navigation) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            
            {/* User Account / Auth Actions */}
            {currentUser ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowAccountMenu(!showAccountMenu)}
                  className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all border shadow-2xs cursor-pointer ${
                    isAdmin
                      ? 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900'
                      : 'bg-purple-50 hover:bg-purple-100 border-purple-200 text-purple-950'
                  }`}
                  title="إدارة الحساب"
                >
                  {isAdmin ? (
                    <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-600 shrink-0" />
                  ) : (
                    <Building2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-purple-600 shrink-0" />
                  )}
                  <span className="max-w-[70px] sm:max-w-[130px] truncate font-bold">
                    {isAdmin ? 'المدير' : (currentPharmacy?.name || currentUser.name)}
                  </span>
                  <ChevronDown className="w-2.5 h-2.5 sm:w-3 sm:h-3 opacity-60" />
                </button>

                {/* Account Dropdown */}
                {showAccountMenu && (
                  <>
                    <div 
                      className="fixed inset-0 z-40 bg-slate-900/10 backdrop-blur-2xs" 
                      onClick={() => setShowAccountMenu(false)} 
                    />
                    <div className="absolute left-0 top-full mt-2 w-72 max-w-[calc(100vw-24px)] bg-white rounded-2xl shadow-2xl ring-1 ring-black/10 border border-slate-100 p-2.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                      
                      {/* Current Account Profile Header */}
                      <div className="px-3 py-2.5 mb-2 bg-slate-50 rounded-xl border border-slate-100">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            الحساب المسجل حالياً
                          </span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            isAdmin 
                              ? 'bg-amber-100 text-amber-900 border-amber-300'
                              : isWarehouse
                              ? 'bg-teal-100 text-teal-900 border-teal-300'
                              : 'bg-purple-100 text-purple-900 border-purple-200'
                          }`}>
                            {isAdmin ? 'مدير المنصة' : isWarehouse ? 'مخزن أدوية (Orga)' : 'صيدلية'}
                          </span>
                        </div>
                        <p className="text-xs font-black text-slate-900 truncate">
                          {isAdmin ? 'د. أحمد (مدير المنصة)' : (currentPharmacy?.name || currentUser.name)}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5" dir="ltr">
                          {currentUser.phone}
                        </p>
                      </div>

                      {/* Menu Options */}
                      <div className="space-y-1">
                        {(isWarehouse || isAdmin) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (isAdminView) onToggleAdminView();
                              if (onSelectTab) onSelectTab('warehouse-portal');
                              setShowAccountMenu(false);
                            }}
                            className="w-full text-right px-3 py-2 rounded-xl text-xs flex items-center justify-between transition-all cursor-pointer bg-slate-50 hover:bg-slate-100 text-slate-900 font-bold border border-slate-200"
                          >
                            <div className="flex items-center gap-2">
                              <Server className="w-4 h-4 text-purple-600 shrink-0" />
                              <div>
                                <p className="font-bold text-slate-900">لوحات تحكم المخازن (Desktop Bridge)</p>
                                <p className="text-[10px] text-slate-500">متابعة الفواتير الإلكترونية المعتمدة وباسوردات المخازن</p>
                              </div>
                            </div>
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              if (!isAdminView) onToggleAdminView();
                              setShowAccountMenu(false);
                            }}
                            className={`w-full text-right px-3 py-2 rounded-xl text-xs flex items-center justify-between transition-all cursor-pointer ${
                              isAdminView 
                                ? 'bg-amber-50 text-amber-950 font-black border border-amber-300 shadow-xs' 
                                : 'hover:bg-slate-50 text-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                              <div>
                                <p className="font-bold text-slate-900">لوحة تحكم المدير</p>
                                <p className="text-[10px] text-slate-500">إدارة الصيدليات والطلبات والتوصيل</p>
                              </div>
                            </div>
                            {isAdminView && <span className="w-2 h-2 rounded-full bg-amber-600 shrink-0" />}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            if (isAdminView) onToggleAdminView();
                            setShowAccountMenu(false);
                          }}
                          className={`w-full text-right px-3 py-2 rounded-xl text-xs flex items-center justify-between transition-all cursor-pointer ${
                            !isAdminView 
                              ? 'bg-purple-50 text-purple-950 font-black border border-purple-200 shadow-xs' 
                              : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <Pill className="w-4 h-4 text-purple-600 shrink-0" />
                            <div>
                              <p className="font-bold text-slate-900">سوق الدواء</p>
                              <p className="text-[10px] text-slate-500">تصفح العروض وشراء الأصناف</p>
                            </div>
                          </div>
                          {!isAdminView && <span className="w-2 h-2 rounded-full bg-purple-600 shrink-0" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setShowAccountMenu(false);
                            onOpenAuth('register');
                          }}
                          className="w-full text-right px-3 py-2 rounded-xl text-xs flex items-center gap-2 text-purple-700 hover:bg-purple-50 transition-colors cursor-pointer border border-purple-100"
                        >
                          <Plus className="w-4 h-4 text-purple-600 shrink-0" />
                          <div>
                            <p className="font-bold text-purple-900">تسجيل صيدلية جديدة</p>
                            <p className="text-[10px] text-purple-600">إنشاء حساب لصيدلية أخرى</p>
                          </div>
                        </button>
                      </div>

                      {/* Logout Action */}
                      <div className="mt-2 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => {
                            setShowAccountMenu(false);
                            onLogout();
                          }}
                          className="w-full text-right px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors flex items-center gap-2 cursor-pointer"
                        >
                          <LogOut className="w-4 h-4 text-rose-500 shrink-0" />
                          <span>تسجيل الخروج</span>
                        </button>
                      </div>

                    </div>
                  </>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="btn-3d-glass flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-black text-slate-800 cursor-pointer"
                title="الحساب وتسجيل الدخول"
              >
                <UserIcon className="w-3.5 h-3.5 text-purple-600 stroke-[2.5]" />
                <span className="font-bold">الحساب</span>
              </button>
            )}

            {/* Quick Add Offer button on desktop (for pharmacies only) */}
            {currentUser && !isAdminView && !isWarehouse && (
              <button
                type="button"
                onClick={onOpenAddOffer}
                className="btn-3d-purple hidden md:flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black text-white cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 stroke-[3]" />
                <span>أضف عرض</span>
              </button>
            )}

            {/* PWA Install Button */}
            <button
              type="button"
              onClick={handleInstallClick}
              className="btn-3d-glass flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold text-slate-800 cursor-pointer shrink-0"
              title="تثبيت تطبيق سوق الدواء"
              aria-label="تثبيت التطبيق"
            >
              <MonitorDown className="w-3.5 h-3.5 text-purple-600 stroke-[2.5]" />
              <span className="hidden md:inline font-black">تثبيت التطبيق</span>
            </button>

            {/* Cart Icon (for pharmacies only) */}
            {!isAdminView && !isWarehouse && (
              <button
                type="button"
                onClick={onOpenCart}
                className="btn-3d-glass relative p-2 sm:p-2.5 rounded-xl text-purple-700 shrink-0 cursor-pointer"
                title="سلة المشتريات"
                aria-label="سلة المشتريات"
              >
                <ShoppingCart className="w-4 h-4 stroke-[2.5]" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-[10px] font-black w-4.5 h-4.5 rounded-full flex items-center justify-center shadow-[0_2px_6px_rgba(147,51,234,0.4)] border border-white">
                    {cartCount}
                  </span>
                )}
              </button>
            )}

          </div>

        </div>
      </div>
    </header>
  );
};
