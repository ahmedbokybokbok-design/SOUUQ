import React, { Component, ErrorInfo, ReactNode } from 'react';
import { RefreshCw, Pill } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.warn('ErrorBoundary caught rendering error:', error, errorInfo);
  }

  handleReset = () => {
    try {
      this.setState({ hasError: false, error: undefined });
    } catch {
      window.location.reload();
    }
  };

  handleHardReset = () => {
    try {
      localStorage.clear();
      sessionStorage.clear();
      window.location.reload();
    } catch {
      window.location.reload();
    }
  };

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F9FB] flex items-center justify-center p-4 text-center font-['Tajawal',sans-serif]" dir="rtl">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-xl border border-purple-100 space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mx-auto">
              <Pill className="w-8 h-8" />
            </div>

            <div>
              <h1 className="text-xl font-black text-slate-900">سوق الدواء</h1>
              <p className="text-xs text-slate-500 mt-1">
                حدث تنبيه أثناء عرض الشاشة، اضغط للتحديث واستعادة الواجهة فوراً.
              </p>
              {this.state.error && (
                <div className="mt-2 p-2 bg-slate-50 rounded-xl border border-slate-100 text-[10px] text-slate-400 font-mono text-left overflow-x-auto max-h-24">
                  {this.state.error.message || String(this.state.error)}
                </div>
              )}
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={this.handleReset}
                className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-black text-sm flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md"
              >
                <RefreshCw className="w-4 h-4" />
                <span>إعادة تحميل الشاشة</span>
              </button>

              <button
                type="button"
                onClick={this.handleHardReset}
                className="w-full py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-xs transition-colors cursor-pointer"
              >
                إعادة ضبط البيانات والبدء
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
