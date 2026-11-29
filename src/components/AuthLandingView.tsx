import React, { useState } from 'react';
import { 
  Building2, 
  User, 
  Phone, 
  MapPin, 
  Lock, 
  AlertCircle, 
  CheckCircle2, 
  ArrowRight,
  Eye,
  EyeOff
} from 'lucide-react';
import { User as UserType } from '../types';
import { AppLogo } from './AppLogo';
import { MapLocationPicker } from './MapLocationPicker';

interface AuthLandingViewProps {
  onLogin: (identifier: string, password: string) => Promise<{ success: boolean; error?: string; user?: UserType }> | { success: boolean; error?: string; user?: UserType };
  onRegister: (data: {
    pharmacyName: string;
    ownerName: string;
    phone: string;
    governorate: string;
    area: string;
    address: string;
    latitude?: number;
    longitude?: number;
    password?: string;
  }) => Promise<{ success: boolean; error?: string; user?: UserType }> | { success: boolean; error?: string; user?: UserType };
  initialMode?: 'login' | 'register';
}

export const AuthLandingView: React.FC<AuthLandingViewProps> = ({
  onLogin,
  onRegister,
  initialMode = 'login',
}) => {
  const [activeTab, setActiveTab] = useState<'login' | 'register'>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Login form state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form state
  const [pharmacyName, setPharmacyName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [registerPhone, setRegisterPhone] = useState('');
  const [governorate, setGovernorate] = useState('القاهرة');
  const [area, setArea] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState<number>(30.0588);
  const [longitude, setLongitude] = useState<number>(31.3361);
  const [registerPassword, setRegisterPassword] = useState('');

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage('');
    setSuccessMessage('');

    if (!loginIdentifier.trim()) {
      setErrorMessage('يرجى إدخال اسم المستخدم أو رقم الهاتف');
      return;
    }
    if (!loginPassword.trim()) {
      setErrorMessage('يرجى إدخال كلمة المرور');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await onLogin(loginIdentifier.trim(), loginPassword.trim());
      if (!res.success) {
        setErrorMessage(res.error || 'اسم المستخدم أو كلمة المرور غير صحيحة');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage('');
    setSuccessMessage('');

    if (!pharmacyName.trim() || !ownerName.trim() || !registerPhone.trim()) {
      setErrorMessage('يرجى ملء جميع الحقول الأساسية المطلوبة');
      return;
    }

    if (!registerPassword.trim() || registerPassword.length < 3) {
      setErrorMessage('يرجى تعيين كلمة مرور للحساب');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await onRegister({
        pharmacyName: pharmacyName.trim(),
        ownerName: ownerName.trim(),
        phone: registerPhone.trim(),
        governorate,
        area: area.trim() || 'المنطقة الرئيسية',
        address: address.trim(),
        latitude,
        longitude,
        password: registerPassword.trim(),
      });

      if (!res.success) {
        setErrorMessage(res.error || 'تعذر إنشاء الحساب، قد يكون رقم الهاتف مسجلاً مسبقاً');
      } else {
        setSuccessMessage('تم إرسال طلب تسجيل الصيدلية بنجاح وهو بانتظار اعتماد الإدارة.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center py-4 px-3 sm:px-6" dir="rtl">
      
      {/* Brand Logo at top */}
      <div className="flex justify-center mb-5">
        <div className="p-3.5 rounded-3xl bg-white/95 shadow-[0_12px_30px_rgba(15,23,42,0.12)] border border-white">
          <AppLogo size="lg" subtitle="سوق الصيدليات والمخازن" />
        </div>
      </div>

      {/* Main 3D Auth Card */}
      <div className="w-full max-w-md card-3d p-4 sm:p-6 rounded-3xl relative overflow-hidden shadow-2xl">
        
        {/* Subtle Top Glow line */}
        <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-purple-500 via-rose-500 to-indigo-500" />

        {/* 3D Tabs Switcher */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100/90 rounded-2xl border border-slate-200/80 mb-5">
          <button
            type="button"
            onClick={() => {
              setActiveTab('login');
              setErrorMessage('');
            }}
            className={`py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'login'
                ? 'btn-3d-purple text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 font-bold'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>تسجيل الدخول</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('register');
              setErrorMessage('');
            }}
            className={`py-2 px-3 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
              activeTab === 'register'
                ? 'btn-3d-purple text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 font-bold'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>إنشاء حساب صيدلية</span>
          </button>
        </div>

        {/* Error Alert Message */}
        {errorMessage && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-start gap-2 animate-in fade-in duration-150 leading-relaxed">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Success Alert Message */}
        {successMessage && (
          <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2 animate-in fade-in duration-150">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* ===================== TAB 1: LOGIN (PASSWORD REQUIRED) ===================== */}
        {activeTab === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            {/* Registered Phone or Username Input */}
            <div className="space-y-1">
              <label className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-purple-600" />
                <span>رقم الهاتف المسجل أو اسم المستخدم</span>
              </label>
              <input
                type="text"
                value={loginIdentifier}
                onChange={e => setLoginIdentifier(e.target.value)}
                placeholder="رقم الهاتف المسجل (010...) أو اسم المستخدم"
                className="w-full bg-slate-50 border border-slate-200 hover:border-purple-300 focus:border-purple-600 focus:bg-white rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-100 transition-all shadow-inner"
                dir="auto"
                autoComplete="username"
                required
              />
            </div>

            {/* Password Input */}
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-purple-600" />
                  <span>كلمة المرور</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-[11px] text-slate-400 hover:text-purple-600 font-bold flex items-center gap-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  <span>{showPassword ? 'إخفاء' : 'إظهار'}</span>
                </button>
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                value={loginPassword}
                onChange={e => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-slate-50 border border-slate-200 hover:border-purple-300 focus:border-purple-600 focus:bg-white rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-100 transition-all shadow-inner"
                dir="ltr"
                autoComplete="current-password"
                required
              />
            </div>

            {/* 3D Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-xl btn-3d-purple text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 cursor-pointer shadow-md mt-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <span>{isSubmitting ? 'جاري التحقق والدخول...' : 'تسجيل الدخول'}</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </button>
          </form>
        ) : (
          /* ===================== TAB 2: REGISTER PHARMACY ===================== */
          <form onSubmit={handleRegisterSubmit} className="space-y-3">
            
            <div className="space-y-1">
              <label className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-purple-600" />
                <span>اسم الصيدلية</span>
              </label>
              <input
                type="text"
                value={pharmacyName}
                onChange={e => setPharmacyName(e.target.value)}
                placeholder="مثال: صيدلية الأمل"
                className="w-full bg-slate-50 border border-slate-200 hover:border-purple-300 focus:border-purple-600 focus:bg-white rounded-xl px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none transition-all"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-purple-600" />
                  <span>اسم الصيدلي / المالك</span>
                </label>
                <input
                  type="text"
                  value={ownerName}
                  onChange={e => setOwnerName(e.target.value)}
                  placeholder="د. محمد أحمد"
                  className="w-full bg-slate-50 border border-slate-200 hover:border-purple-300 focus:border-purple-600 focus:bg-white rounded-xl px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none transition-all"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-purple-600" />
                  <span>رقم الهاتف للتواصل</span>
                </label>
                <input
                  type="tel"
                  value={registerPhone}
                  onChange={e => setRegisterPhone(e.target.value)}
                  placeholder="010XXXXXXXX"
                  className="w-full bg-slate-50 border border-slate-200 hover:border-purple-300 focus:border-purple-600 focus:bg-white rounded-xl px-3 py-2 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none transition-all"
                  dir="ltr"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-black text-slate-700">المحافظة</label>
                <select
                  value={governorate}
                  onChange={e => setGovernorate(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-2 text-xs text-slate-800 font-bold focus:bg-white focus:outline-none focus:border-purple-600 cursor-pointer"
                >
                  <option value="القاهرة">القاهرة</option>
                  <option value="الجيزة">الجيزة</option>
                  <option value="الإسكندرية">الإسكندرية</option>
                  <option value="القليوبية">القليوبية</option>
                  <option value="الدقهلية">الدقهلية</option>
                  <option value="الشرقية">الشرقية</option>
                  <option value="الغربية">الغربية</option>
                  <option value="المنوفية">المنوفية</option>
                  <option value="البحيرة">البحيرة</option>
                  <option value="أسيوط">أسيوط</option>
                  <option value="سوهاج">سوهاج</option>
                  <option value="قنا">قنا</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-black text-slate-700">المنطقة / الحي</label>
                <input
                  type="text"
                  value={area}
                  onChange={e => setArea(e.target.value)}
                  placeholder="مثال: مدينة نصر"
                  className="w-full bg-slate-50 border border-slate-200 hover:border-purple-300 focus:border-purple-600 focus:bg-white rounded-xl px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none transition-all"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-purple-600" />
                <span>العنوان بالتفصيل</span>
              </label>
              <input
                type="text"
                value={address}
                onChange={e => setAddress(e.target.value)}
                placeholder="شارع 15 متفرع من..."
                className="w-full bg-slate-50 border border-slate-200 hover:border-purple-300 focus:border-purple-600 focus:bg-white rounded-xl px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none transition-all"
              />
            </div>

            {/* Map Location Picker */}
            <div className="pt-1">
              <MapLocationPicker
                latitude={latitude}
                longitude={longitude}
                onChange={({ lat, lng }) => {
                  setLatitude(lat);
                  setLongitude(lng);
                }}
              />
            </div>

            {/* Password */}
            <div className="space-y-1">
              <label className="text-xs font-black text-slate-700 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-purple-600" />
                <span>تعيين كلمة المرور للحساب</span>
              </label>
              <input
                type="password"
                value={registerPassword}
                onChange={e => setRegisterPassword(e.target.value)}
                placeholder="أدخل كلمة المرور"
                className="w-full bg-slate-50 border border-slate-200 hover:border-purple-300 focus:border-purple-600 focus:bg-white rounded-xl px-3.5 py-2 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none transition-all"
                dir="ltr"
                required
              />
            </div>

            {/* 3D Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-xl btn-3d-emerald text-white text-xs sm:text-sm font-black flex items-center justify-center gap-2 cursor-pointer shadow-md mt-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <span>{isSubmitting ? 'جاري تسجيل الصيدلية...' : 'تأكيد وإنشاء حساب الصيدلية'}</span>
              <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
            </button>

          </form>
        )}

      </div>

    </div>
  );
};
