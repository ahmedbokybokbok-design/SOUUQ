import React, { useState } from 'react';
import { X, Building2, Lock, Phone, MapPin, Check } from 'lucide-react';
import { Warehouse, AccountStatus } from '../types';
import { store } from '../services/marketplaceStore';

interface WarehouseFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  warehouseToEdit?: Warehouse | null;
  onSuccess: (message: string) => void;
}

export const WarehouseFormModal: React.FC<WarehouseFormModalProps> = ({
  isOpen,
  onClose,
  warehouseToEdit,
  onSuccess,
}) => {
  const [name, setName] = useState(warehouseToEdit?.name || '');
  const [managerName, setManagerName] = useState(warehouseToEdit?.managerName || '');
  const [phone, setPhone] = useState(warehouseToEdit?.phone || '');
  const [password, setPassword] = useState('');
  const [governorate, setGovernorate] = useState(warehouseToEdit?.governorate || 'القاهرة');
  const [area, setArea] = useState(warehouseToEdit?.area || '');
  const [address, setAddress] = useState(warehouseToEdit?.address || '');
  const [deliveryCoverage, setDeliveryCoverage] = useState(warehouseToEdit?.deliveryCoverage || 'القاهرة الكبرى والجيزة');
  const [minOrderValue, setMinOrderValue] = useState<number>(warehouseToEdit?.minOrderValue || 500);
  const [status, setStatus] = useState<AccountStatus>(warehouseToEdit?.status || 'active');
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      setErrorMsg('يرجى إدخال اسم المستودع ورقم هاتف الدخول');
      return;
    }

    if (!warehouseToEdit && password.trim().length < 6) {
      setErrorMsg('يجب تعيين كلمة مرور قوية لا تقل عن 6 أحرف للمستودع الجديد');
      return;
    }

    if (warehouseToEdit && password.trim().length > 0 && password.trim().length < 6) {
      setErrorMsg('كلمة المرور الجديدة يجب ألا تقل عن 6 أحرف');
      return;
    }

    if (warehouseToEdit) {
      const updates: Parameters<typeof store.updateWarehouse>[1] = {
        name: name.trim(),
        managerName: managerName.trim() || name.trim(),
        phone: phone.trim(),
        governorate: governorate.trim(),
        area: area.trim(),
        address: address.trim(),
        deliveryCoverage: deliveryCoverage.trim(),
        minOrderValue: Number(minOrderValue) || 500,
        status,
      };
      if (password.trim()) {
        updates.password = password.trim();
      }
      const ok = store.updateWarehouse(warehouseToEdit.id, updates);

      if (ok) {
        onSuccess(`تم حفظ وتحديث بيانات مستودع (${name}) بنجاح!`);
        onClose();
      } else {
        setErrorMsg('تعذر حفظ التعديلات');
      }
    } else {
      const res = store.addWarehouse({
        name: name.trim(),
        managerName: managerName.trim() || name.trim(),
        phone: phone.trim(),
        password: password.trim(),
        governorate: governorate.trim(),
        area: area.trim(),
        address: address.trim(),
        deliveryCoverage: deliveryCoverage.trim(),
        minOrderValue: Number(minOrderValue) || 500,
        status,
      });

      if (res.success) {
        onSuccess(`تمت إضافة المستودع الجديد (${name}) وتعيين كلمة المرور بنجاح!`);
        onClose();
      } else {
        setErrorMsg(res.error || 'تعذر إضافة المستودع');
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150" dir="rtl">
      <div 
        className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-indigo-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900">
                {warehouseToEdit ? `تعديل بيانات وباسورد: ${warehouseToEdit.name}` : 'إضافة مخزن جديد مع كلمة المرور'}
              </h3>
              <p className="text-[11px] text-slate-500">
                تسجيل بيانات المستودع واعتمادات الدخول للوحة التحكم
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

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto space-y-3.5 flex-1 text-right">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">اسم المستودع / شركة الأدوية *</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="مثال: شركة المتحدة للتوزيع، مخزن الأهرام للأدوية..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">رقم هاتف الدخول (اسم المستخدم) *</label>
              <input
                type="tel"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="010XXXXXXXX أو 16XXX"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono text-slate-800 focus:outline-none focus:border-indigo-600 text-left"
                dir="ltr"
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                {warehouseToEdit ? 'كلمة مرور جديدة (اختياري)' : 'كلمة المرور / الباسورد *'}
              </label>
              <div className="relative">
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder={warehouseToEdit ? 'اتركه فارغاً للإبقاء على الحالية' : '6 أحرف على الأقل'}
                  minLength={warehouseToEdit && !password ? undefined : 6}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono text-slate-800 focus:outline-none focus:border-indigo-600 text-left bg-amber-50/40"
                  dir="ltr"
                  required={!warehouseToEdit}
                />
                <Lock className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">اسم المسؤول / المدير المسؤول</label>
              <input
                type="text"
                value={managerName}
                onChange={e => setManagerName(e.target.value)}
                placeholder="د. أحمد، أ. محمود..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">حالة الحساب</label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value as AccountStatus)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600 bg-white"
              >
                <option value="active">نشط ومفعل 🟢</option>
                <option value="pending">قيد المراجعة 🟡</option>
                <option value="disabled">موقوف مؤقتاً 🔴</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">المحافظة</label>
              <select
                value={governorate}
                onChange={e => setGovernorate(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600 bg-white"
              >
                <option value="القاهرة">القاهرة</option>
                <option value="الجيزة">الجيزة</option>
                <option value="القليوبية">القليوبية</option>
                <option value="الإسكندرية">الإسكندرية</option>
                <option value="الشرقية">الشرقية</option>
                <option value="الغربية">الغربية</option>
                <option value="الدقهلية">الدقهلية</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">المنطقة / الحي</label>
              <input
                type="text"
                value={area}
                onChange={e => setArea(e.target.value)}
                placeholder="المنطقة الصناعية، العبور، الدقي..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 block mb-1">العنوان التفصيلي ومقر المستودع</label>
            <input
              type="text"
              value={address}
              onChange={e => setAddress(e.target.value)}
              placeholder="شارع 15 متفرع من المنطقة اللوجستية..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">نطاق التغطية والتوزيع</label>
              <input
                type="text"
                value={deliveryCoverage}
                onChange={e => setDeliveryCoverage(e.target.value)}
                placeholder="القاهرة والجيزة"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">الحد الأدنى للطلب (ج.م)</label>
              <input
                type="number"
                value={minOrderValue}
                onChange={e => setMinOrderValue(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-indigo-600 font-mono"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-3">
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-xs transition-colors cursor-pointer"
            >
              {warehouseToEdit ? 'حفظ تعديلات المستودع والباسورد' : 'إضافة المخزن وتفعيل حسابه الآن'}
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
