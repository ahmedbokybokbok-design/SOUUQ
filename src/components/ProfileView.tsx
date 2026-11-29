import React from 'react';
import { 
  Building2, 
  Phone, 
  MapPin, 
  ShieldCheck, 
  LogOut,
  Clock,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { Pharmacy, User as UserType } from '../types';

interface ProfileViewProps {
  currentUser?: UserType;
  currentPharmacy?: Pharmacy;
  onOpenAdmin?: () => void;
  onLogout: () => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  currentUser,
  currentPharmacy,
  onOpenAdmin,
  onLogout,
  onOpenAuth,
}) => {
  const isAdmin = currentUser?.role === 'admin';

  if (!currentUser) {
    return (
      <div className="p-8 sm:p-12 text-center bg-white rounded-3xl border border-slate-200 text-slate-700 max-w-lg mx-auto space-y-4 my-8 shadow-xs">
        <div className="w-16 h-16 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center text-red-700 mx-auto">
          <Building2 className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-slate-900">حساب الصيدلية</h2>
        <p className="text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
          قم بتسجيل الدخول أو إنشاء حساب صيدلية جديد لإدارة بياناتك، إضافة العروض، متابعة المبيعات والطلبات والتوصيل.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => onOpenAuth && onOpenAuth('register')}
            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition-colors shadow-sm shadow-red-500/20 cursor-pointer"
          >
            تسجيل صيدلية جديدة
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth && onOpenAuth('login')}
            className="w-full sm:w-auto px-6 py-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
          >
            تسجيل الدخول
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-20 md:pb-8 max-w-2xl mx-auto">
      
      {/* Pharmacy / User Profile Card */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-xs space-y-5">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="w-14 h-14 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center text-red-700 shrink-0">
            {isAdmin ? (
              <ShieldCheck className="w-8 h-8 text-amber-600" />
            ) : (
              <Building2 className="w-8 h-8 text-red-700" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-black text-slate-900 truncate">
                {isAdmin 
                  ? (currentUser?.name || 'د. أحمد (مدير المنصة)')
                  : (currentPharmacy?.name || currentUser?.name || 'صيدليتي')}
              </h1>
              <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${
                isAdmin
                  ? 'bg-amber-50 text-amber-900 border-amber-300'
                  : currentPharmacy?.status === 'active'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}>
                {isAdmin ? 'مدير المنصة' : currentPharmacy?.status === 'active' ? 'حساب معتمد' : 'قيد المراجعة'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {isAdmin
                ? `البريد الإلكتروني: ${currentUser?.email || 'ahmedbokybokbok@gmail.com'}`
                : `الصيدلي المسؤول: ${currentPharmacy?.ownerName || currentUser?.name}`}
            </p>
          </div>
        </div>

        {/* Status Notice if pharmacy is pending */}
        {!isAdmin && currentPharmacy?.status === 'pending' && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
            <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold">طلبك قيد المراجعة والتدقيق</p>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                يتم الآن مراجعة بيانات صيدليتك وتوثيقها من قِبل إدارة المنصة. ستتمكن من تفعيل كامل إمكانيات البيع والشراء فور اعتماد الحساب.
              </p>
            </div>
          </div>
        )}

        {/* Details Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="text-slate-400 font-semibold flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-red-600" />
              <span>رقم الهاتف:</span>
            </span>
            <p className="font-bold text-slate-900 text-sm mr-5" dir="ltr">
              {currentUser?.phone || currentPharmacy?.phone || '01000000000'}
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="text-slate-400 font-semibold flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-red-600" />
              <span>المحافظة والمنطقة:</span>
            </span>
            <p className="font-bold text-slate-900 text-sm mr-5">
              {currentPharmacy?.governorate || currentUser?.governorate || 'القاهرة'} - {currentPharmacy?.area || currentUser?.area || 'المنطقة'}
            </p>
          </div>

          <div className="sm:col-span-2 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
            <span className="text-slate-400 font-semibold flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-red-600" />
              <span>العنوان بالتفصيل:</span>
            </span>
            <p className="font-bold text-slate-900 text-xs mr-5">
              {currentPharmacy?.address || currentUser?.address || 'غير محدد'}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="pt-2 space-y-2">
          {isAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="w-full p-3 rounded-2xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-amber-700" />
              <span>الانتقال إلى لوحة تحكم المدير</span>
            </button>
          )}

          <button
            type="button"
            onClick={onLogout}
            className="w-full p-3 rounded-2xl bg-slate-100 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 border border-slate-200 text-slate-700 text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج من الحساب</span>
          </button>
        </div>
      </div>

      {/* Platform Guarantee & Privacy Info */}
      <div className="p-4 rounded-3xl bg-slate-100 border border-slate-200 text-xs text-slate-600 space-y-1">
        <p className="font-bold text-slate-800">خصوصية وأمان البيانات:</p>
        <p className="text-[11px] leading-relaxed">
          جميع بيانات الصيدليات وسجلات المبيعات والطلبات معزولة ومحمية بالكامل ولا يمكن لأي طرف آخر الاطلاع على معلوماتك الخاصة.
        </p>
      </div>

    </div>
  );
};
