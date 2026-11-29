import React from 'react';
import { 
  X, 
  Home, 
  Store, 
  PlusCircle, 
  Package, 
  ClipboardList, 
  User, 
  ShieldCheck, 
  MonitorDown, 
  LogOut, 
  LogIn, 
  Building2,
  ChevronLeft,
  Server,
  Sparkles,
  Truck
} from 'lucide-react';
import { User as UserType, Pharmacy, ActiveTab } from '../types';
import { AppLogo } from './AppLogo';

interface NavigationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: string;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenAddOffer: () => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onLogout: () => void;
  currentUser?: UserType;
  currentPharmacy?: Pharmacy;
  isAdminView: boolean;
  onToggleAdminView: () => void;
  ordersCount: number;
  onOpenInstallModal: () => void;
}

export const NavigationDrawer: React.FC<NavigationDrawerProps> = ({
  isOpen,
  onClose,
  activeTab,
  onSelectTab,
  onOpenAddOffer,
  onOpenAuth,
  onLogout,
  currentUser,
  currentPharmacy,
  isAdminView,
  onToggleAdminView,
  ordersCount,
}) => {
  if (!isOpen) return null;

  const isAdmin = currentUser?.role === 'admin';
  const isWarehouse = currentUser?.role === 'warehouse';

  const handleNavClick = (tab: ActiveTab) => {
    if (isAdminView) {
      onToggleAdminView();
    }
    onSelectTab(tab);
    onClose();
  };

  const navItems: { id: ActiveTab; label: string; icon: any; desc: string; badge?: number; highlight?: boolean }[] = isWarehouse
    ? [
        {
          id: 'warehouse-home' as ActiveTab,
          label: 'الرئيسية للمخزن',
          icon: Home,
          desc: 'اختيار لوحة التحكم أو جملة المخازن B2B'
        },
        {
          id: 'warehouse-b2b' as ActiveTab,
          label: 'من مخزن لمخزن (إكسل جملة الجملة)',
          icon: Truck,
          desc: 'رفع شيت إكسل مخزنك وشراء صفقات الجملة من المخازن الأخرى',
          highlight: true
        },
        { 
          id: 'warehouse-portal' as ActiveTab, 
          label: 'لوحة التحكم ومراقبة الفواتير (Desktop Bridge)', 
          icon: Server, 
          desc: 'مراقبة الفواتير الإلكترونية المعتمدة والأرصدة والربط المباشر'
        },
        { id: 'account', label: 'بيانات حساب المخزن', icon: User, desc: 'بيانات الدخول وتفاصيل المخزن' },
      ]
    : [
        { id: 'home', label: 'الرئيسية (لوحة التحكم)', icon: Home, desc: 'ملخص الحساب والوصول السريع' },
        { 
          id: 'cosmetics' as ActiveTab, 
          label: 'سوق الكوزماتكس والتجميل', 
          icon: Sparkles, 
          desc: 'مستحضرات تجميل أصلية بخصومات جملة وفواتير معتمدة',
          highlight: true
        },
        { 
          id: 'market', 
          label: 'أصناف الصيدليات', 
          icon: Store, 
          desc: 'تبادل وشراء الأدوية والفائض بين الصيدليات'
        },
        { 
          id: 'warehouse-market', 
          label: 'المخازن والموردين', 
          icon: Building2, 
          desc: 'طلب الأدوية ومقارنة أسعار كبرى شركات التوزيع والمخازن'
        },
        { id: 'my-offers', label: 'عروضي المعروضة للبيع', icon: Package, desc: 'أصناف صيدليتك المعروضة للبيع في سوق الرواكد' },
        { id: 'my-orders', label: 'سجل الطلبات (مشترياتي ومبيعاتي)', icon: ClipboardList, desc: 'متابعة الشحن وحالات الطلب وبيانات المشترين للتوصيل', badge: ordersCount },
        ...(isAdmin ? [{ 
          id: 'warehouse-portal' as ActiveTab, 
          label: 'لوحة تحكم المخزن (Desktop Bridge)', 
          icon: Server, 
          desc: 'إدارة طلبات التوريد وسيرفر الربط والفواتير' 
        },
        {
          id: 'warehouse-b2b' as ActiveTab,
          label: 'سوق من مخزن لمخزن B2B (إكسل جملة)',
          icon: Truck,
          desc: 'إدارة ومراقبة عروض وطلبات الجملة بين المخازن'
        }] : []),
        { id: 'account', label: 'حسابي وبيانات الصيدلية', icon: User, desc: 'بيانات الصيدلية والعنوان والموقع' },
      ];

  return (
    <div className="fixed inset-0 z-50 flex" dir="rtl">
      {/* Backdrop overlay */}
      <div 
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-2xs transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Drawer panel sliding in from the right */}
      <div className="relative w-80 max-w-[85vw] bg-white h-full shadow-2xl flex flex-col z-10 animate-in slide-in-from-right duration-200 border-l border-slate-200">
        
        {/* Drawer Header */}
        <div className="p-4 border-b border-purple-900/50 bg-gradient-to-l from-slate-950 via-purple-950 to-slate-950 text-white flex items-center justify-between">
          <AppLogo size="sm" variant="dark" subtitle="سوق الصيدليات والمخازن" />

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            aria-label="إغلاق القائمة"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current user summary if logged in */}
        {currentUser && (
          <div className="p-3 bg-slate-50 border-b border-slate-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0 ${
                  isAdmin ? 'bg-amber-600' : isWarehouse ? 'bg-teal-600' : 'bg-purple-600'
                }`}>
                  {isAdmin ? <ShieldCheck className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-black text-slate-900 truncate">
                    {isAdmin ? 'المدير' : (currentPharmacy?.name || currentUser.name)}
                  </p>
                  <p className="text-[10px] text-slate-500 font-mono truncate" dir="ltr">
                    {currentUser.phone}
                  </p>
                </div>
              </div>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                isAdmin 
                  ? 'bg-amber-100 text-amber-900 border-amber-300' 
                  : isWarehouse 
                  ? 'bg-teal-100 text-teal-900 border-teal-300' 
                  : 'bg-purple-100 text-purple-900 border-purple-200'
              }`}>
                {isAdmin ? 'مدير' : isWarehouse ? 'مخزن أدوية' : 'صيدلية'}
              </span>
            </div>
          </div>
        )}

        {/* Quick Add Offer button (for pharmacies only) */}
        {!isWarehouse && (
          <div className="p-3 border-b border-slate-100">
            <button
              type="button"
              onClick={() => {
                onOpenAddOffer();
                onClose();
              }}
              className="w-full py-2.5 px-3 rounded-xl btn-3d-purple text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4 shrink-0" />
              <span>+ عرض صنف في سوق الرواكد</span>
            </button>
          </div>
        )}

        {/* Navigation items list */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {navItems.map(item => {
            const IconComponent = item.icon;
            const isActive = activeTab === item.id && !isAdminView;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full text-right p-2.5 rounded-xl transition-all flex items-center justify-between cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-purple-50 to-purple-100/70 border border-purple-200 text-purple-950 font-black shadow-xs -translate-y-0.5'
                    : item.highlight
                    ? 'bg-slate-50 hover:bg-teal-50/50 border border-teal-200/60 text-slate-900 font-bold'
                    : 'hover:bg-slate-50 text-slate-700 font-medium'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 shadow-2xs ${
                    isActive
                      ? 'btn-3d-purple text-white'
                      : item.highlight
                      ? 'bg-gradient-to-b from-teal-50 to-teal-100 border border-teal-200 text-teal-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}>
                    <IconComponent className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs truncate font-bold">{item.label}</p>
                    <p className="text-[10px] text-slate-400 truncate">{item.desc}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 mr-1">
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="bg-rose-500 text-white text-[10px] font-black px-1.5 py-0.2 rounded-full shadow-xs">
                      {item.badge}
                    </span>
                  )}
                  {item.highlight && (
                    <span className="w-2 h-2 rounded-full bg-teal-500 shadow-xs animate-pulse" />
                  )}
                  <ChevronLeft className="w-4 h-4 text-slate-300" />
                </div>
              </button>
            );
          })}
        </div>

        {/* Bottom Drawer Actions */}
        <div className="p-3 border-t border-slate-100 bg-slate-50 space-y-2">
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                if (!isAdminView) onToggleAdminView();
                onClose();
              }}
              className="w-full py-2 px-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 font-bold text-xs flex items-center justify-between hover:bg-amber-100 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-700" />
                <span>لوحة تحكم المدير</span>
              </div>
              <ChevronLeft className="w-4 h-4 text-amber-500" />
            </button>
          )}

          {currentUser ? (
            <button
              type="button"
              onClick={() => {
                onLogout();
                onClose();
              }}
              className="w-full py-2 px-3 rounded-xl text-rose-600 hover:bg-rose-50 font-bold text-xs flex items-center gap-2 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4 text-rose-500" />
              <span>تسجيل الخروج</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onOpenAuth('login');
                onClose();
              }}
              className="w-full py-2.5 px-3 rounded-xl btn-3d-purple text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>تسجيل الدخول / إنشاء حساب</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
