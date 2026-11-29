import React, { useState, useEffect } from 'react';
import { 
  X, 
  Pill, 
  Building2, 
  AlertCircle, 
  Clock
} from 'lucide-react';
import { User as UserType } from '../types';
import { store } from '../services/marketplaceStore';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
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
  onLogin: (identifier: string, password: string) => Promise<{ success: boolean; error?: string; user?: UserType }> | { success: boolean; error?: string; user?: UserType };
  initialMode?: 'login' | 'register';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onRegister,
  onLogin,
  initialMode = 'login',
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [registerRole, setRegisterRole] = useState<'pharmacy' | 'warehouse'>('pharmacy');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingSubmittedInfo, setPendingSubmittedInfo] = useState<{
    name: string;
    ownerName: string;
    phone: string;
    role: 'pharmacy' | 'warehouse';
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setErrorMessage('');
      setPendingSubmittedInfo(null);
    }
  }, [isOpen, initialMode]);

  // Register Fields
  const [pharmacyName, setPharmacyName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [governorate, setGovernorate] = useState('القاهرة');
  const [area, setArea] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState<number>(30.0588);
  const [longitude, setLongitude] = useState<number>(31.3361);
  const [password, setPassword] = useState('');

  // Login Field
  const [loginPhone, setLoginPhone] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  if (!isOpen) return null;

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage('');

    if (!pharmacyName.trim() || !phone.trim() || !ownerName.trim()) {
      setErrorMessage('يرجى تعبئة جميع الحقول الأساسية المطلوبة');
      return;
    }

    if (!password.trim()) {
      setErrorMessage('يرجى تعيين كلمة مرور للحساب');
      return;
    }

    setIsSubmitting(true);
    try {
      let res: { success: boolean; error?: string };
      if (registerRole === 'warehouse') {
        res = await store.registerWarehouse({
          name: pharmacyName.trim(),
          managerName: ownerName.trim(),
          phone: phone.trim(),
          governorate,
          area: area.trim() || 'المنطقة الصناعية',
          address: address.trim(),
          password: password.trim(),
        });
      } else {
        res = await onRegister({
          pharmacyName: pharmacyName.trim(),
          ownerName: ownerName.trim(),
          phone: phone.trim(),
          governorate,
          area: area.trim() || 'المنطقة الرئيسية',
          address: address.trim(),
          latitude,
          longitude,
          password: password.trim(),
        });
      }

      if (!res.success) {
        setErrorMessage(res.error || 'فشل إنشاء الحساب');
      } else {
        setPendingSubmittedInfo({
          name: pharmacyName.trim(),
          ownerName: ownerName.trim(),
          phone: phone.trim(),
          role: registerRole,
        });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage('');

    if (!loginPhone.trim()) {
      setErrorMessage('يرجى إدخال اسم المستخدم أو رقم الهاتف');
      return;
    }

    if (!loginPassword.trim()) {
      setErrorMessage('يرجى إدخال كلمة المرور');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await onLogin(loginPhone, loginPassword);
      if (!res.success) {
        setErrorMessage(res.error || 'تعذر تسجيل الدخول');
      } else {
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150" dir="rtl">
      <div 
        className="bg-white rounded-3xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 relative my-auto max-h-[92vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-purple-600 text-white flex items-center justify-center shadow-xs">
              <Pill className="w-5 h-5 rotate-45" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">
                {mode === 'register' ? 'إنشاء حساب صيدلية جديدة' : 'تسجيل الدخول إلى سوق الدواء'}
              </h2>
              <p className="text-[11px] text-slate-500">
                منصة الصيدليات المعتمدة لشراء ومقارنة الأدوية
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-200/60 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Area */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
          
          {/* Success state after registration pending review */}
          {pendingSubmittedInfo ? (
            <div className="space-y-4 text-center py-4">
              <div className="w-16 h-16 rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto animate-in zoom-in duration-200">
                <Clock className="w-8 h-8 animate-pulse" />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-lg font-black text-slate-900">
                  تم استلام طلب التسجيل بنجاح!
                </h3>
                <p className="text-xs text-slate-600 max-w-xs mx-auto leading-relaxed">
                  طلب تسجيل {pendingSubmittedInfo.role === 'warehouse' ? 'مستودع أدوية' : 'صيدلية'}{' '}
                  <strong className="text-slate-900 font-bold">{pendingSubmittedInfo.name}</strong>{' '}
                  قيد المراجعة والاعتماد حالياً من قِبل إدارة المنصة. سيتم تفعيل حسابك فور الموافقة.
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold transition-all cursor-pointer"
              >
                حسناً، فهمت
              </button>
            </div>
          ) : (
            <>
              {/* Mode switch tabs: Login vs Register */}
              <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-2xl border border-slate-200 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => { setMode('login'); setErrorMessage(''); }}
                  className={`py-2 rounded-xl transition-all cursor-pointer ${
                    mode === 'login' ? 'bg-white text-indigo-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  تسجيل الدخول
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('register'); setErrorMessage(''); }}
                  className={`py-2 rounded-xl transition-all cursor-pointer ${
                    mode === 'register' ? 'bg-white text-indigo-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  حساب جديد
                </button>
              </div>

              {/* Error message */}
              {errorMessage && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* 1. LOGIN FORM (Password required) */}
              {mode === 'login' ? (
                <form onSubmit={handleLoginSubmit} className="space-y-3">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      رقم الهاتف المسجل أو اسم المستخدم:
                    </label>
                    <input
                      type="text"
                      value={loginPhone}
                      onChange={e => setLoginPhone(e.target.value)}
                      placeholder="رقم الهاتف المسجل (010...) أو اسم المستخدم"
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:bg-white focus:outline-none focus:border-indigo-600"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      كلمة المرور:
                    </label>
                    <input
                      type="password"
                      value={loginPassword}
                      onChange={e => setLoginPassword(e.target.value)}
                      placeholder="••••••"
                      required
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:bg-white focus:outline-none focus:border-indigo-600"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs transition-all shadow-xs cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? 'جاري التحقق...' : 'تسجيل الدخول'}
                  </button>
                </form>
              ) : (
                /* 2. REGISTRATION FORM (Pharmacy or Warehouse) */
                <form onSubmit={handleRegisterSubmit} className="space-y-3">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1.5">
                      نوع الحساب المطلوب تسجيله:
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setRegisterRole('pharmacy')}
                        className={`py-2 px-3 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          registerRole === 'pharmacy'
                            ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <Pill className="w-3.5 h-3.5" />
                        <span>صيدلية</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setRegisterRole('warehouse')}
                        className={`py-2 px-3 rounded-xl border text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                          registerRole === 'warehouse'
                            ? 'bg-indigo-700 text-white border-indigo-700 shadow-xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <Building2 className="w-3.5 h-3.5" />
                        <span>مستودع أدوية</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      {registerRole === 'warehouse' ? 'اسم المستودع / المخزن التجاري *' : 'اسم الصيدلية التجاري *'}
                    </label>
                    <input
                      type="text"
                      value={pharmacyName}
                      onChange={e => setPharmacyName(e.target.value)}
                      placeholder={registerRole === 'warehouse' ? 'مثال: مستودع فارما إكسبريس للأدوية' : 'مثال: صيدلية الأمل الحديثة'}
                      required
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      {registerRole === 'warehouse' ? 'اسم مدير المستودع / المسؤول *' : 'اسم الصيدلي المسؤول / المالك *'}
                    </label>
                    <input
                      type="text"
                      value={ownerName}
                      onChange={e => setOwnerName(e.target.value)}
                      placeholder={registerRole === 'warehouse' ? 'أ. محمود عبد العال' : 'د. أحمد عبد الرحمن'}
                      required
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      {registerRole === 'warehouse' ? 'رقم هاتف / واتساب المستودع *' : 'رقم هاتف الصيدلية (الموبايل) *'}
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      placeholder="01012345678"
                      required
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">المحافظة *</label>
                      <select
                        value={governorate}
                        onChange={e => setGovernorate(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600 bg-white"
                      >
                        <option value="القاهرة">القاهرة</option>
                        <option value="الجيزة">الجيزة</option>
                        <option value="القليوبية">القليوبية</option>
                        <option value="الإسكندرية">الإسكندرية</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-700 block mb-1">المنطقة / الحي *</label>
                      <input
                        type="text"
                        value={area}
                        onChange={e => setArea(e.target.value)}
                        placeholder={registerRole === 'warehouse' ? 'المنطقة الصناعية، العبور، النزهة...' : 'مدينة نصر، المعادي، الدقي...'}
                        required
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">العنوان التفصيلي *</label>
                    <input
                      type="text"
                      value={address}
                      onChange={e => setAddress(e.target.value)}
                      placeholder="شارع 15 متفرع من..."
                      required
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">تعيين كلمة مرور للحساب *</label>
                    <input
                      type="password"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="كلمة مرور لحماية الحساب"
                      required
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className={`w-full py-2.5 rounded-xl text-white font-black text-xs transition-all shadow-xs cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                      registerRole === 'warehouse'
                        ? 'bg-indigo-700 hover:bg-indigo-800'
                        : 'bg-purple-600 hover:bg-purple-700'
                    }`}
                  >
                    {isSubmitting
                      ? 'جاري التحقق من البيانات وحفظ الحساب...'
                      : registerRole === 'warehouse'
                      ? 'إرسال طلب تسجيل المستودع للاعتماد'
                      : 'إرسال طلب تسجيل الصيدلية للاعتماد'}
                  </button>
                </form>
              )}
            </>
          )}

        </div>
      </div>
    </div>
  );
};
