import React, { useState } from 'react';
import { 
  MonitorDown, 
  X, 
  Smartphone, 
  Share2, 
  CheckCircle2, 
  Sparkles,
  ExternalLink,
  Star,
  Lock
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({ isOpen, onClose }) => {
  const { isInstalled, isIOS, hasNativePrompt, install } = usePWAInstall();
  const [isInstalling, setIsInstalling] = useState(false);

  if (!isOpen) return null;

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

  const handleInstallClick = async () => {
    setIsInstalling(true);
    try {
      if (hasNativePrompt) {
        const success = await install();
        if (success) {
          onClose();
        }
      }
    } finally {
      setIsInstalling(false);
    }
  };

  const currentAppUrl = typeof window !== 'undefined' ? window.location.href : '/';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/65 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="fixed inset-0" 
        onClick={onClose} 
      />
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden z-10 flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-200 text-right">
        
        {/* Header with App Brand Banner */}
        <div className="relative bg-gradient-to-br from-red-700 via-red-600 to-rose-700 text-white p-5 sm:p-6 text-center overflow-hidden">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 left-4 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>

          {/* App Icon */}
          <div className="mx-auto w-16 h-16 rounded-2xl bg-white p-1 shadow-xl ring-4 ring-white/20 mb-2.5 flex items-center justify-center">
            <img 
              src="/pwa-192x192.png" 
              alt="شعار سوق الدواء" 
              className="w-full h-full rounded-xl object-contain"
            />
          </div>

          <h2 className="text-xl font-black tracking-tight flex items-center justify-center gap-2">
            <span>تثبيت تطبيق سوق الدواء</span>
            <span className="p-1 rounded-lg bg-white/20">
              <MonitorDown className="w-4 h-4 text-white" />
            </span>
          </h2>
          <p className="text-xs text-red-100 mt-1 max-w-sm mx-auto">
            تطبيق سريع ومستقل على جهازك بدون الحاجة لكتابة الرابط في كل مرة
          </p>

          <div className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[11px] font-bold text-white border border-white/20">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>يعمل مثل التطبيقات الأصلية على الكمبيوتر والموبايل</span>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1 text-slate-800">

          {/* Browser Address Bar Illustration (Matching user screenshot) */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90 shadow-xs">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-black text-slate-700 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-red-600" />
                شكل الزر في متصفح Google Chrome على الكمبيوتر:
              </span>
              <span className="text-[10px] font-bold text-slate-400 bg-white px-2 py-0.5 rounded-full border border-slate-200">
                شريط العنوان (URL)
              </span>
            </div>

            {/* Mock Chrome Omnibox */}
            <div className="bg-white rounded-xl border border-slate-300 p-1.5 flex items-center justify-between gap-2 shadow-inner" dir="ltr">
              <div className="flex items-center gap-1.5 pl-2 text-slate-400 text-xs truncate">
                <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span className="text-slate-600 text-[11px] font-mono truncate">https://.../souq-adwya</span>
              </div>

              {/* Exact Icons from screenshot */}
              <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-1 pr-1.5 shrink-0 border border-slate-200">
                <div 
                  className="flex items-center justify-center p-1 rounded-md bg-red-100/80 text-red-700 border border-red-300 shadow-xs animate-pulse"
                  title="زر التثبيت على الكمبيوتر (Install App)"
                >
                  <MonitorDown className="w-4 h-4 stroke-[2.5]" />
                </div>
                <div className="p-1 text-slate-400 hover:text-slate-600">
                  <Star className="w-3.5 h-3.5" />
                </div>
              </div>
            </div>

            <p className="text-[11px] text-slate-600 mt-2 leading-relaxed text-right">
              هذا الزر <strong className="text-slate-900 inline-flex items-center gap-0.5 px-1 py-0.5 bg-slate-200 rounded text-[10px]"><MonitorDown className="w-3 h-3 text-red-600 inline" /> تثبيت</strong> يظهر في أقصى يمين شريط العنوان بمتصفحك لتثبيت التطبيق على سطح المكتب بضغطة واحدة.
            </p>
          </div>
          
          {/* Status & Actions */}
          {isInstalled ? (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-1.5">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <h3 className="text-sm font-black text-emerald-950">التطبيق مثبت بالفعل على جهازك!</h3>
              <p className="text-xs text-emerald-800 leading-relaxed">
                يمكنك فتحه في أي وقت مباشرة من قائمة البرامج أو سطح المكتب بدون متصفح.
              </p>
            </div>
          ) : hasNativePrompt ? (
            <div className="space-y-2.5">
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-1">
                <p className="font-black flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>متصفحك جاهز للتثبيت الفوري الآن!</span>
                </p>
                <p className="text-[11px] text-emerald-800 leading-relaxed">
                  اضغط على الزر بالأسفل لتثبيت سوق الدواء على شاشتك الرئيسية وسطح المكتب فوراً.
                </p>
              </div>

              <button
                type="button"
                onClick={handleInstallClick}
                disabled={isInstalling}
                className="w-full py-3.5 px-4 rounded-2xl bg-red-600 hover:bg-red-700 active:scale-[0.99] text-white font-black text-sm shadow-lg shadow-red-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <MonitorDown className="w-5 h-5" />
                <span>{isInstalling ? 'جاري التثبيت...' : 'تثبيت التطبيق الآن على الجهاز'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {isInIframe && (
                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-2">
                  <p className="font-black flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>لظهور الزر في شريط متصفحك بالأعلى (Chrome URL bar):</span>
                  </p>
                  <p className="text-[11px] text-amber-900 leading-relaxed">
                    أنت تتصفح حالياً من داخل نافذة المعاينة. افتح الرابط في نافذة مستقلة ليظهر لك الزر الموضح بالصورة <span className="font-bold">🖥️⬇️</span> في شريط المتصفح فوراً.
                  </p>
                  <a
                    href={currentAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>فتح التطبيق في نافذة مستقلة كاملة</span>
                  </a>
                </div>
              )}
            </div>
          )}

          {/* Desktop & Mobile Guide */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {/* Desktop Guide */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-900">
                <MonitorDown className="w-4 h-4 text-red-600 shrink-0" />
                <span>الكمبيوتر (Chrome / Edge):</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                اضغط على أيقونة الشاشة والسهم <strong className="text-slate-900">🖥️⬇️</strong> في شريط الرابط بالأعلى واختر <strong>تثبيت (Install)</strong>.
              </p>
            </div>

            {/* Mobile Guide */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-900">
                {isIOS ? (
                  <Share2 className="w-4 h-4 text-amber-600 shrink-0" />
                ) : (
                  <Smartphone className="w-4 h-4 text-red-600 shrink-0" />
                )}
                <span>الهاتف (أندرويد / آيفون):</span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                {isIOS 
                  ? 'اضغط زر المشاركة في سفاري ثم "إضافة إلى الصفحة الرئيسية".' 
                  : 'من قائمة الـ 3 نقاط اختر "تثبيت التطبيق" لتنزيل الأيقونة.'}
              </p>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center gap-2">
          {isInIframe && (
            <a
              href={currentAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 py-2.5 px-3 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
              <span>فتح بنافذة جديدة</span>
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition-colors cursor-pointer"
          >
            إغلاق
          </button>
        </div>

      </div>
    </div>
  );
};
