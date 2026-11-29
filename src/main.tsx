import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { registerSW } from 'virtual:pwa-register';
import { store } from './services/marketplaceStore.ts';

if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    store.recordOperationalEvent('client', 'error', event.message || 'Unhandled client error', 'WINDOW_ERROR');
  });
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason instanceof Error ? event.reason.message : String(event.reason || 'Unhandled promise rejection');
    store.recordOperationalEvent('client', 'error', reason, 'UNHANDLED_REJECTION');
  });
}

// Handle Service Worker: unregister in dev/preview to prevent stale cache lockouts
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    try {
      registerSW({ immediate: true });
    } catch (err) {
      console.warn('SW registration skipped:', err);
    }
  } else {
    // Actively clear any leftover service workers that might intercept dev server traffic
    navigator.serviceWorker.getRegistrations().then((registrations) => {
      for (const reg of registrations) {
        reg.unregister().catch(() => {});
      }
    }).catch(() => {});
    if ('caches' in window) {
      caches.keys().then((names) => {
        for (const name of names) {
          caches.delete(name).catch(() => {});
        }
      }).catch(() => {});
    }
  }
}

const rootElement = document.getElementById('root');
if (rootElement) {
  try {
    createRoot(rootElement).render(
      <StrictMode>
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </StrictMode>,
    );
  } catch (err) {
    console.error('Initial render error:', err);
    rootElement.innerHTML = `
      <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;background:#F8F9FB;font-family:sans-serif;direction:rtl;padding:20px;">
        <div style="background:#fff;padding:24px;border-radius:20px;box-shadow:0 10px 30px rgba(0,0,0,0.06);max-width:400px;width:100%;text-align:center;">
          <h2 style="color:#7c3aed;margin:0 0 8px 0;font-size:20px;">سوق الدواء</h2>
          <p style="color:#64748b;font-size:13px;margin:0 0 16px 0;">يرجى إعادة تحميل الصفحة لتحديث التطبيق.</p>
          <button onclick="window.location.reload()" style="background:#7c3aed;color:#fff;border:none;padding:12px 20px;border-radius:12px;font-weight:bold;cursor:pointer;width:100%;">إعادة التحميل</button>
        </div>
      </div>
    `;
  }
}
