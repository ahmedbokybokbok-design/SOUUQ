/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef, useCallback, lazy, Suspense } from 'react';
import { store, SliceVersions } from './services/marketplaceStore';
import { 
  User, 
  Pharmacy, 
  Product, 
  CartItem, 
  Order, 
  ActiveTab, 
  ProductCategory,
  OrderStatus,
  DeliveryMethod,
  Warehouse,
  WarehouseProduct,
  GroupedMedicineOffer
} from './types';

// Core lightweight shell components
import { BottomNav } from './components/BottomNav';
import { WarehouseBottomNav } from './components/WarehouseBottomNav';
import { HomeView } from './components/HomeView';
import { NavigationDrawer } from './components/NavigationDrawer';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

// Lazy-loaded heavy views & modals for faster initial bundle load on mobile
const MarketplaceView = lazy(() => import('./components/MarketplaceView').then(m => ({ default: m.MarketplaceView })));
const MyOffersView = lazy(() => import('./components/MyOffersView').then(m => ({ default: m.MyOffersView })));
const MyOrdersView = lazy(() => import('./components/MyOrdersView').then(m => ({ default: m.MyOrdersView })));
const ProfileView = lazy(() => import('./components/ProfileView').then(m => ({ default: m.ProfileView })));
const AdminDashboard = lazy(() => import('./components/AdminDashboard').then(m => ({ default: m.AdminDashboard })));
const CartDrawer = lazy(() => import('./components/CartDrawer').then(m => ({ default: m.CartDrawer })));
const ProductDetailsModal = lazy(() => import('./components/ProductDetailsModal').then(m => ({ default: m.ProductDetailsModal })));
const AddOfferModal = lazy(() => import('./components/AddOfferModal').then(m => ({ default: m.AddOfferModal })));
const OrderConfirmationModal = lazy(() => import('./components/OrderConfirmationModal').then(m => ({ default: m.OrderConfirmationModal })));
const AuthModal = lazy(() => import('./components/AuthModal').then(m => ({ default: m.AuthModal })));
const PWAInstallModal = lazy(() => import('./components/PWAInstallModal').then(m => ({ default: m.PWAInstallModal })));
const WarehouseMarketView = lazy(() => import('./components/WarehouseMarketView').then(m => ({ default: m.WarehouseMarketView })));
const WarehouseDashboard = lazy(() => import('./components/WarehouseDashboard').then(m => ({ default: m.WarehouseDashboard })));
const WarehouseHomeView = lazy(() => import('./components/WarehouseHomeView').then(m => ({ default: m.WarehouseHomeView })));
const WarehouseB2BMarketView = lazy(() => import('./components/WarehouseB2BMarketView').then(m => ({ default: m.WarehouseB2BMarketView })));
const CosmeticsMarketView = lazy(() => import('./components/CosmeticsMarketView').then(m => ({ default: m.CosmeticsMarketView })));
const AuthLandingView = lazy(() => import('./components/AuthLandingView').then(m => ({ default: m.AuthLandingView })));

const ViewLoader: React.FC = () => (
  <div className="min-h-[45vh] flex flex-col items-center justify-center gap-3 text-slate-500">
    <div className="w-8 h-8 rounded-full border-3 border-purple-600 border-t-transparent animate-spin" />
    <span className="text-xs font-bold">جاري تحميل القسم...</span>
  </div>
);

export default function App() {
  // Store reactive state
  const [currentUser, setCurrentUser] = useState<User | undefined>(store.getCurrentUser());
  const [currentPharmacy, setCurrentPharmacy] = useState<Pharmacy | undefined>(store.getCurrentPharmacy());
  const [allUsers, setAllUsers] = useState<User[]>(store.getAllUsers());
  const [allPharmacies, setAllPharmacies] = useState<Pharmacy[]>(store.getPharmacies());
  const [products, setProducts] = useState<Product[]>(store.getProducts());
  const [cartItems, setCartItems] = useState<CartItem[]>(store.getCartItems());
  const [orders, setOrders] = useState<Order[]>(store.getOrders());
  const [warehouses, setWarehouses] = useState<Warehouse[]>(store.getWarehouses());
  const [warehouseProducts, setWarehouseProducts] = useState<WarehouseProduct[]>(store.getWarehouseProducts());
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('wh-ibn-sina');

  const activeWarehouse = useMemo(() => {
    return (
      warehouses.find(w => w.id === selectedWarehouseId) ||
      store.getWarehouseById(currentUser?.warehouseId || '') ||
      warehouses[0]
    );
  }, [warehouses, selectedWarehouseId, currentUser?.warehouseId]);

  const groupedOffers = useMemo(() => {
    return store.getGroupedMedicineOffers();
  }, [warehouses, products, warehouseProducts]);

  // -------------------------------------------------------------
  // UI State & Mobile Back Button Navigation History Management
  // -------------------------------------------------------------
  const initialTab = useMemo<ActiveTab>(() => {
    const user = store.getCurrentUser();
    if (user?.role === 'warehouse') return 'warehouse-home';
    return 'home';
  }, []);

  const [activeTab, setActiveTab] = useState<ActiveTab>(initialTab);
  const [isAdminView, setIsAdminView] = useState<boolean>(() => {
    const user = store.getCurrentUser();
    return user?.role === 'admin';
  });
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [marketCategoryFilter, setMarketCategoryFilter] = useState<ProductCategory | 'all'>('all');
  const [ordersFlowFilter, setOrdersFlowFilter] = useState<'purchases' | 'sales'>('purchases');

  // Modals & Drawers
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAddOfferOpen, setIsAddOfferOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isOrderConfirmOpen, setIsOrderConfirmOpen] = useState(false);
  const [selectedProductForDetails, setSelectedProductForDetails] = useState<Product | null>(null);
  const [isNavDrawerOpen, setIsNavDrawerOpen] = useState(false);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);

  // Toast notifications
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  }, []);

  // History tracking refs
  const tabHistoryRef = useRef<ActiveTab[]>([initialTab]);
  const lastBackPressRef = useRef<number>(0);

  // Synchronized state ref to avoid stale closures in window popstate event
  const stateRef = useRef({
    activeTab,
    isAdminView,
    isCartOpen,
    isAddOfferOpen,
    isAuthModalOpen,
    isOrderConfirmOpen,
    selectedProductForDetails,
    isNavDrawerOpen,
    isInstallModalOpen,
  });

  stateRef.current = {
    activeTab,
    isAdminView,
    isCartOpen,
    isAddOfferOpen,
    isAuthModalOpen,
    isOrderConfirmOpen,
    selectedProductForDetails,
    isNavDrawerOpen,
    isInstallModalOpen,
  };

  // Navigates to a tab and registers in browser history
  const navigateToTab = useCallback((newTab: ActiveTab, pushHistory = true) => {
    if (stateRef.current.isAdminView) {
      setIsAdminView(false);
    }
    if (newTab === stateRef.current.activeTab) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (pushHistory) {
      window.history.pushState({ type: 'tab', tab: newTab }, '');
      tabHistoryRef.current.push(newTab);
    }
    setActiveTab(newTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Modal open triggers with browser history push
  const handleOpenCart = useCallback(() => {
    window.history.pushState({ type: 'modal', name: 'cart' }, '');
    setIsCartOpen(true);
  }, []);

  const handleOpenProductDetails = useCallback((product: Product) => {
    window.history.pushState({ type: 'modal', name: 'product-details', id: product.productId }, '');
    setSelectedProductForDetails(product);
  }, []);

  const handleOpenNavDrawer = useCallback(() => {
    window.history.pushState({ type: 'modal', name: 'drawer' }, '');
    setIsNavDrawerOpen(true);
  }, []);

  const handleOpenAddOffer = useCallback(() => {
    window.history.pushState({ type: 'modal', name: 'add-offer' }, '');
    setIsAddOfferOpen(true);
  }, []);

  const handleOpenAuth = useCallback((mode: 'login' | 'register' = 'login') => {
    window.history.pushState({ type: 'modal', name: 'auth' }, '');
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  }, []);

  const handleOpenOrderConfirm = useCallback(() => {
    window.history.pushState({ type: 'modal', name: 'order-confirm' }, '');
    setIsOrderConfirmOpen(true);
  }, []);

  const handleOpenInstallModal = useCallback(() => {
    window.history.pushState({ type: 'modal', name: 'install' }, '');
    setIsInstallModalOpen(true);
  }, []);

  const handleToggleAdminView = useCallback(() => {
    if (currentUser?.role !== 'admin') {
      setIsAdminView(false);
      return;
    }
    setIsAdminView(prev => {
      const next = !prev;
      if (next) {
        window.history.pushState({ type: 'admin' }, '');
      }
      return next;
    });
  }, [currentUser?.role]);

  // Modal close handler: if currently on a modal history state, pop it cleanly
  const handleCloseModal = useCallback((fallbackClose: () => void) => {
    if (window.history.state && (window.history.state.type === 'modal' || window.history.state.type === 'admin')) {
      window.history.back();
    } else {
      fallbackClose();
    }
  }, []);

  // Listen to popstate event (fired on Android/iOS mobile back button or browser back)
  useEffect(() => {
    // Replace initial state with root marker
    window.history.replaceState({ type: 'root', tab: initialTab }, '');

    const onPopState = () => {
      const s = stateRef.current;

      // Priority 1: Close any open modal or drawer
      if (s.isNavDrawerOpen) {
        setIsNavDrawerOpen(false);
        return;
      }
      if (s.isCartOpen) {
        setIsCartOpen(false);
        return;
      }
      if (s.selectedProductForDetails) {
        setSelectedProductForDetails(null);
        return;
      }
      if (s.isOrderConfirmOpen) {
        setIsOrderConfirmOpen(false);
        return;
      }
      if (s.isAuthModalOpen) {
        setIsAuthModalOpen(false);
        return;
      }
      if (s.isAddOfferOpen) {
        setIsAddOfferOpen(false);
        return;
      }
      if (s.isInstallModalOpen) {
        setIsInstallModalOpen(false);
        return;
      }

      // Priority 2: Close Admin View if active
      if (s.isAdminView) {
        setIsAdminView(false);
        return;
      }

      // Priority 3: Go back to previous tab in tab history
      if (tabHistoryRef.current.length > 1) {
        tabHistoryRef.current.pop(); // remove current active tab
        const prevTab = tabHistoryRef.current[tabHistoryRef.current.length - 1];
        if (prevTab) {
          setActiveTab(prevTab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
      }

      // Priority 4: At root screen - protect against accidental app exit with double-tap
      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        // Double tap confirmed -> Allow back to proceed to browser/home screen
        window.history.back();
      } else {
        lastBackPressRef.current = now;
        // Keep user inside the app by re-pushing root state
        window.history.pushState({ type: 'root', tab: s.activeTab }, '');
        showToast('اضغط رجوع مرة أخرى للخروج من التطبيق', 'info');
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, [initialTab, showToast]);

  const prevSlicesRef = useRef<SliceVersions | null>(null);
  const prevUserIdRef = useRef<string | undefined>(store.getCurrentUser()?.userId);

  // Sync with store on changes and on mount to guarantee fresh re-render without re-cloning unaffected slices
  useEffect(() => {
    const syncState = () => {
      const nextSlices = store.getSliceVersions();
      const prevSlices = prevSlicesRef.current;
      const u = store.getCurrentUser();
      const userIdChanged = u?.userId !== prevUserIdRef.current;

      if (!prevSlices || userIdChanged || nextSlices.users !== prevSlices.users) {
        setCurrentUser(u ? { ...u } : undefined);
        setAllUsers([...store.getAllUsers()]);
      }
      if (!prevSlices || userIdChanged || nextSlices.pharmacies !== prevSlices.pharmacies || nextSlices.users !== prevSlices.users) {
        const pharm = store.getCurrentPharmacy();
        setCurrentPharmacy(pharm ? { ...pharm } : undefined);
        setAllPharmacies([...store.getPharmacies()]);
      }
      if (!prevSlices || nextSlices.products !== prevSlices.products) {
        setProducts([...store.getProducts()]);
      }
      if (!prevSlices || userIdChanged || nextSlices.cart !== prevSlices.cart) {
        setCartItems([...store.getCartItems()]);
      }
      if (!prevSlices || nextSlices.orders !== prevSlices.orders) {
        setOrders(store.getOrders());
      }
      if (!prevSlices || nextSlices.warehouses !== prevSlices.warehouses || userIdChanged) {
        setWarehouses(store.getWarehouses());
        setWarehouseProducts(store.getWarehouseProducts());
      }

      prevSlicesRef.current = nextSlices;
      prevUserIdRef.current = u?.userId;

      // If logged out or not admin, close admin view
      if (u?.role !== 'admin') {
        setIsAdminView(prev => (prev ? false : prev));
      }

      // If warehouse user, ensure they stay on warehouse tabs
      if (u?.role === 'warehouse') {
        setActiveTab(prev => (
          ['warehouse-home', 'warehouse-portal', 'warehouse-b2b', 'account'].includes(prev)
            ? prev
            : 'warehouse-home'
        ));
      }
    };

    // Initial sync
    syncState();

    const unsubscribe = store.subscribe(() => {
      syncState();
    });
    return unsubscribe;
  }, []);

  // Handlers
  const handleAddToCart = (product: Product, quantity: number): boolean => {
    if (!currentUser) {
      setAuthModalMode('register');
      setIsAuthModalOpen(true);
      showToast('لا يمكن الشراء بدون حساب. يرجى إنشاء حساب صيدلية أو تسجيل الدخول أولاً', 'error');
      return false;
    }
    if (currentUser.role === 'admin') {
      showToast('حساب المدير للإشراف فقط ولا يقوم بعمليات الشراء', 'error');
      return false;
    }
    if (currentUser.role === 'warehouse') {
      showToast('حساب المخزن مخصص للتوريد فقط', 'error');
      return false;
    }
    if (currentUser.status === 'disabled' || currentUser.status === 'rejected') {
      showToast('حسابك غير مفعل لإجراء عمليات الشراء', 'error');
      return false;
    }
    const res = store.addToCart(product, quantity);
    if (res.success) {
      showToast(`تمت إضافة ${quantity} من (${product.name}) إلى السلة بنجاح`);
      return true;
    } else {
      showToast(res.error || 'تعذر إضافة الصنف إلى السلة', 'error');
      return false;
    }
  };

  const handleAddToCartFromWarehouse = (whProduct: WarehouseProduct, quantity: number) => {
    if (!currentUser) {
      setAuthModalMode('register');
      setIsAuthModalOpen(true);
      showToast('لا يمكن الشراء بدون حساب. يرجى إنشاء حساب صيدلية أو تسجيل الدخول أولاً', 'error');
      return { success: false, error: 'يرجى تسجيل الدخول أو إنشاء حساب' };
    }
    if (currentUser.role === 'admin') {
      showToast('حساب المدير للإشراف فقط ولا يقوم بعمليات الشراء', 'error');
      return { success: false, error: 'حساب المدير للإشراف فقط' };
    }
    if (currentUser.role === 'warehouse') {
      showToast('حساب المخزن مخصص للتوريد والمبيعات، والشراء مخصص لحسابات الصيدليات', 'error');
      return { success: false, error: 'حساب المخزن للتوريد فقط' };
    }
    if (currentUser.status === 'disabled' || currentUser.status === 'rejected') {
      showToast('حساب الصيدلية غير مفعل لإجراء عمليات الشراء', 'error');
      return { success: false, error: 'الحساب غير مفعل' };
    }
    const res = store.addToCartFromWarehouse(whProduct, quantity);
    if (res.success) {
      showToast(`تمت إضافة ${quantity} من (${whProduct.name}) من مخزن (${whProduct.warehouseName}) إلى السلة بنجاح!`);
    } else {
      showToast(res.error || 'تعذر إضافة الصنف إلى السلة', 'error');
    }
    return res;
  };

  const handleUpdateCartQty = (productId: string, qty: number) => {
    const res = store.updateCartQuantity(productId, qty);
    if (!res.success && res.error) {
      showToast(res.error, 'error');
    }
  };

  const handleRemoveCartItem = (productId: string) => {
    store.removeFromCart(productId);
    showToast('تم حذف الصنف من السلة');
  };

  const handleClearCart = () => {
    store.clearCart();
    showToast('تم تفريغ السلة');
  };

  const handlePublishOffer = (data: {
    name: string;
    category: ProductCategory;
    quantity: number;
    sellingPrice: number;
    originalPrice?: number;
    discount?: number;
    notes?: string;
    imageUrl?: string;
  }) => {
    const calcDiscount = data.discount !== undefined
      ? data.discount
      : (data.originalPrice && data.originalPrice > data.sellingPrice
          ? Math.round(((data.originalPrice - data.sellingPrice) / data.originalPrice) * 100)
          : 0);

    const res = store.addOffer({
      name: data.name,
      category: data.category,
      quantity: data.quantity,
      sellingPrice: data.sellingPrice,
      originalPrice: data.originalPrice,
      discount: calcDiscount,
      imageUrl: data.imageUrl || 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=500&auto=format&fit=crop&q=80',
      notes: data.notes,
    });
    if (res.success) {
      showToast(`تم نشر عرض (${data.name}) في السوق بنجاح!`);
      navigateToTab('my-offers');
    }
    return res;
  };

  const handleConfirmOrder = async (deliveryNotes: string) => {
    if (!currentUser) {
      handleOpenAuth('register');
      return { success: false, error: 'لا يمكن إتمام الطلب بدون حساب. يرجى إنشاء حساب صيدلية أولاً' };
    }
    return await store.checkoutOrders(deliveryNotes);
  };

  const handleOrderSuccess = (createdOrders: Order[], purchaseGroupId?: string) => {
    setIsCartOpen(false);
    setIsOrderConfirmOpen(false);
    navigateToTab('my-orders');

    const whOrders = createdOrders.filter(o => o.sourceType === 'warehouse' || o.warehouseId);
    if (whOrders.length > 0 && purchaseGroupId) {
      showToast(`تم إتمام عملية الشراء بنجاح (مجموعة #${purchaseGroupId}) وتقسيمها إلى ${createdOrders.length} طلبات مع الفواتير الرسمية المعتمدة! 🎉`);
    } else if (createdOrders.length > 1) {
      showToast(`تم إرسال طلبك وتقسيمه تلقائياً إلى ${createdOrders.length} طلبات منفصلة لكل جهة بائعة!`);
    } else {
      showToast(`تم إرسال الطلب #${createdOrders[0]?.orderId} بنجاح! سيتم التواصل للتوصيل.`);
    }
  };

  const handleLogin = async (identifier: string, pass: string) => {
    const res = await store.login(identifier, pass);
    if (res.success && res.user) {
      setIsAuthModalOpen(false);
      if (res.user.role === 'admin') {
        setIsAdminView(true);
        showToast('مرحباً د. أحمد! تم تسجيل الدخول كمدير للمنصة.');
      } else if (res.user.role === 'warehouse') {
        setIsAdminView(false);
        navigateToTab('warehouse-home');
        showToast(`مرحباً بك! تم الدخول إلى بوابة مخزن (${res.user.name}).`);
      } else {
        setIsAdminView(false);
        navigateToTab('home');
        showToast(`مرحباً بك! تم تسجيل الدخول بنجاح.`);
      }
    } else {
      showToast(res.error || 'بيانات الدخول غير صحيحة', 'error');
    }
    return res;
  };

  const handleRegister = async (data: {
    pharmacyName: string;
    ownerName: string;
    phone: string;
    governorate: string;
    area: string;
    address: string;
    latitude?: number;
    longitude?: number;
    password?: string;
  }) => {
    const res = await store.registerPharmacy(data);
    if (res.success) {
      setIsAdminView(false);
      setIsAuthModalOpen(false);
      showToast(`تم إرسال طلب تسجيل (${data.pharmacyName}) بنجاح وهو بانتظار موافقة المدير`);
    } else {
      showToast(res.error || 'تعذر إنشاء الحساب', 'error');
    }
    return res;
  };

  const handleLogout = () => {
    store.logout();
    setCurrentUser(undefined);
    setCurrentPharmacy(undefined);
    setCartItems([]);
    setIsAdminView(false);
    navigateToTab('home');
    showToast('تم تسجيل الخروج بنجاح');
  };

  const handleGoToMarket = (cat?: ProductCategory) => {
    setMarketCategoryFilter(cat || 'all');
    navigateToTab('market');
  };

  const handleSyncWarehouse = async (warehouseId: string) => {
    await store.syncWarehouseFromOrga(warehouseId);
    setWarehouses(store.getWarehouses());
  };

  const handleRetryOrgaIntegration = async (orderId: string) => {
    return store.retryOrgaIntegration(orderId);
  };

  // Orders count for current pharmacy
  const myPendingOrdersCount = orders.filter(
    o => currentPharmacy && (o.buyerPharmacyId === currentPharmacy.pharmacyId || o.sellerPharmacyId === currentPharmacy.pharmacyId) && o.status === 'pending'
  ).length;

  return (
    <div className="min-h-screen bg-transparent text-slate-900 flex flex-col font-['Tajawal',sans-serif] selection:bg-purple-600 selection:text-white">
      
      {/* Global Toast Notification */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 max-w-md w-[90%] animate-in fade-in slide-in-from-top-4 duration-200">
          <div className={`p-3.5 rounded-2xl shadow-xl border flex items-center gap-2.5 text-xs font-bold ${
            toast.type === 'error'
              ? 'bg-rose-600 text-white border-rose-700'
              : toast.type === 'info'
              ? 'bg-blue-600 text-white border-blue-500'
              : 'bg-slate-900 text-white border-slate-800'
          }`}>
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-white shrink-0" />
            ) : toast.type === 'info' ? (
              <Info className="w-4 h-4 text-white shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span className="flex-1">{toast.message}</span>
          </div>
        </div>
      )}

      {/* Main Content Area without top header */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-2 sm:px-6 pt-3 sm:pt-4">
        <Suspense fallback={<ViewLoader />}>
        {/* If user is not logged in -> Dedicated Auth Landing Screen (First Entry Page) */}
        {!currentUser ? (
          <AuthLandingView
            onLogin={handleLogin}
            onRegister={handleRegister}
            initialMode={authModalMode}
          />
        ) : isAdminView && currentUser?.role === 'admin' ? (
          <AdminDashboard
            orders={orders}
            pharmacies={allPharmacies}
            products={products}
            warehouses={warehouses}
            onUpdateOrderStatus={(orderId, status, details) => {
              const ok = store.updateOrderStatus(orderId, status, details);
              if (ok) showToast(`تم تحديث حالة الطلب #${orderId}`);
              return ok;
            }}
            onTogglePharmacyStatus={pharmId => {
              const ok = store.togglePharmacyStatus(pharmId);
              if (ok) showToast('تم تحديث حالة الصيدلية');
              return ok;
            }}
            onToggleWarehouseStatus={whId => {
              const ok = store.toggleWarehouseStatus(whId);
              if (ok) {
                setWarehouses(store.getWarehouses());
                showToast('تم تحديث حالة تشغيل المخزن');
              }
              return ok;
            }}
            onApproveWarehouse={whId => {
              const ok = store.approveWarehouse(whId);
              if (ok) {
                setWarehouses(store.getWarehouses());
                showToast('تمت الموافقة واعتماد المستودع بنجاح 🎉');
              }
              return ok;
            }}
            onRejectWarehouse={(whId, reason) => {
              const ok = store.rejectWarehouse(whId, reason);
              if (ok) {
                setWarehouses(store.getWarehouses());
                showToast('تم رفض طلب تسجيل المستودع');
              }
              return ok;
            }}
            onDeleteWarehouse={whId => {
              const ok = store.deleteWarehouse(whId);
              if (ok) {
                setWarehouses(store.getWarehouses());
                showToast('تم حذف المستودع نهائياً');
              }
              return ok;
            }}
            onAddWarehouse={data => {
              const res = store.addWarehouse(data);
              if (res.success) {
                setWarehouses(store.getWarehouses());
                showToast('تمت إضافة المستودع واعتماده بنجاح 🎉');
              } else {
                showToast(res.error || 'تعذر إضافة المستودع');
              }
              return res;
            }}
            onUpdateWarehouse={(whId, updates) => {
              const ok = store.updateWarehouse(whId, updates);
              if (ok) {
                setWarehouses(store.getWarehouses());
                showToast('تم حفظ تعديلات بيانات المستودع بنجاح');
              }
              return ok;
            }}
            onDeleteProduct={prodId => {
              const ok = store.deleteProduct(prodId);
              if (ok) showToast('تم حذف الصنف من السوق بنجاح');
              return ok;
            }}
            onSyncWarehouse={handleSyncWarehouse}
            onApprovePharmacy={pharmId => {
              const ok = store.approvePharmacy(pharmId);
              if (ok) showToast('تمت الموافقة واعتماد الصيدلية بنجاح 🎉');
              return ok;
            }}
            onRejectPharmacy={(pharmId, reason) => {
              const ok = store.rejectPharmacy(pharmId, reason);
              if (ok) showToast('تم رفض تسجيل الصيدلية');
              return ok;
            }}
            onDeletePharmacy={async pharmId => {
              const ok = await store.deletePharmacy(pharmId);
              if (ok) showToast('تم حذف الصيدلية وجميع بياناتها بنجاح');
              return ok;
            }}
            onClearAllPharmacies={async () => {
              await store.clearAllPharmacies();
              showToast('تم مسح جميع الصيدليات المسجلة وتنظيف النظام بنجاح');
            }}
            onDeleteOrder={async (orderId, restoreStock) => {
              const ok = await store.deleteOrder(orderId, restoreStock);
              if (ok) showToast('تم حذف المعاملة نهائياً من النظام بنجاح');
              return ok;
            }}
            onClearOrders={async (filterType) => {
              const res = await store.clearOrders(filterType);
              showToast(`تم حذف ${res.count} معاملة بنجاح وتنظيف السجلات`);
              return res;
            }}
            onResetAndWipeDatabase={async () => {
              const res = await store.resetAndWipeDatabase();
              showToast('تم مسح وتصفير قاعدة البيانات بالكامل والبدء من جديد بنجاح');
              return res;
            }}
            onToggleOfferStatus={prodId => {
              const ok = store.toggleOfferStatus(prodId);
              if (ok) showToast('تم تحديث حالة العرض');
              return ok;
            }}
            onResetSeedData={() => {
              store.resetToSeedData();
              showToast('تمت استعادة البيانات بنجاح');
            }}
            onOpenWarehouseDashboard={whId => {
              setSelectedWarehouseId(whId);
              setIsAdminView(false);
              navigateToTab('warehouse-portal');
            }}
            onCloseAdmin={() => handleCloseModal(() => setIsAdminView(false))}
            onLogout={handleLogout}
          />
        ) : currentUser?.role === 'warehouse' ? (
          /* بوابات ومسارات المستودعات والمخازن المتكاملة */
          (() => {
            const currentWh = store.getWarehouseById(currentUser?.warehouseId || '') || warehouses[0];
            const ownWhProducts = warehouseProducts.filter(p => p.warehouseId === currentWh.id);
            return (
              <>
                {/* 1. الصفحة الرئيسية للمخزن (لوحة التحكم / من مخزن لمخزن إكسل) */}
                {activeTab === 'warehouse-home' && (
                  <WarehouseHomeView
                    warehouse={currentWh}
                    orders={orders}
                    warehouseProducts={ownWhProducts}
                    onGoToPortal={() => navigateToTab('warehouse-portal')}
                    onGoToB2B={() => navigateToTab('warehouse-b2b')}
                  />
                )}

                {/* 2. سوق من مخزن لمخزن B2B (رفع شيت إكسل + شراء جملة الجملة من مخازن أخرى) */}
                {activeTab === 'warehouse-b2b' && (
                  <WarehouseB2BMarketView
                    currentWarehouse={currentWh}
                    warehouses={warehouses}
                    warehouseProducts={warehouseProducts}
                    orders={orders}
                    onOrderCreated={ord =>
                      showToast(`تم إرسال أمر التوريد التجاري #${ord.orderId} بنجاح!`)
                    }
                    onGoToHome={() => navigateToTab('warehouse-home')}
                    onGoToPortal={() => navigateToTab('warehouse-portal')}
                  />
                )}

                {/* 3. حسابي وبيانات المخزن */}
                {activeTab === 'account' && (
                  <ProfileView
                    currentUser={currentUser}
                    currentPharmacy={currentPharmacy}
                    onOpenAuth={handleOpenAuth}
                    onOpenAdmin={() => {}}
                    onLogout={handleLogout}
                  />
                )}

                {/* 6. لوحة تحكم ومراقبة المخزن الرئيسية المباشرة */}
                {activeTab === 'warehouse-portal' && (
                  <WarehouseDashboard
                    warehouse={currentWh}
                    orders={orders}
                    warehouseProducts={ownWhProducts}
                    onUpdateOrderStatus={(orderId, status) => {
                      const ok = store.updateOrderStatus(orderId, status);
                      if (ok) showToast(`تم تحديث حالة الطلب #${orderId}`);
                      return ok;
                    }}
                    onRetryOrgaIntegration={handleRetryOrgaIntegration}
                    onSyncWarehouse={handleSyncWarehouse}
                    onLogout={handleLogout}
                    allWarehouses={warehouses}
                    onSelectWarehouse={setSelectedWarehouseId}
                    isAdmin={false}
                    onGoToB2B={() => navigateToTab('warehouse-b2b')}
                  />
                )}
              </>
            );
          })()
        ) : (
          <>
            {/* Tab: شراء الصيدليات من المخازن وشركات الأدوية مع مقارنة الأسعار */}
            {activeTab === 'warehouse-market' && (
              <WarehouseMarketView
                groupedOffers={groupedOffers}
                warehouses={warehouses}
                currentPharmacy={currentPharmacy}
                onAddToCartFromWarehouse={handleAddToCartFromWarehouse}
                onGoToStagnantMarket={() => navigateToTab('market')}
                onGoBack={() => window.history.back()}
              />
            )}

            {/* Tab: سوق الكوزماتكس والتجميل للصيدليات */}
            {activeTab === 'cosmetics' && (
              <CosmeticsMarketView
                currentUser={currentUser}
                currentPharmacy={currentPharmacy}
                onGoBack={() => window.history.back()}
                onOrderSuccess={ordId => showToast(`تم تسجيل طلب الكوزماتكس #${ordId} بنجاح`)}
              />
            )}

            {/* Tab: لوحة تحكم المخزن للمدير */}
            {activeTab === 'warehouse-portal' && (
              <WarehouseDashboard
                warehouse={activeWarehouse}
                orders={orders}
                warehouseProducts={warehouseProducts.filter(p => p.warehouseId === activeWarehouse?.id)}
                onUpdateOrderStatus={(orderId, status) => {
                  const ok = store.updateOrderStatus(orderId, status);
                  if (ok) showToast(`تم تحديث حالة الطلب #${orderId}`);
                  return ok;
                }}
                onRetryOrgaIntegration={handleRetryOrgaIntegration}
                onSyncWarehouse={handleSyncWarehouse}
                onLogout={handleLogout}
                allWarehouses={warehouses}
                onSelectWarehouse={setSelectedWarehouseId}
                isAdmin={currentUser?.role === 'admin'}
                onGoToB2B={() => navigateToTab('warehouse-b2b')}
                onAddWarehouse={data => {
                  const res = store.addWarehouse(data);
                  if (res.success) showToast('تمت إضافة المستودع وباسورد الدخول بنجاح');
                  return res;
                }}
                onUpdateWarehouse={(id, updates) => {
                  const ok = store.updateWarehouse(id, updates);
                  if (ok) showToast('تم تحديث بيانات المستودع بنجاح');
                  return ok;
                }}
                onDeleteWarehouse={id => {
                  const ok = store.deleteWarehouse(id);
                  if (ok) showToast('تم حذف المستودع بنجاح');
                  return ok;
                }}
              />
            )}

            {/* Tab: سوق من مخزن لمخزن B2B (عند تصفحه من المدير للمستودع النشط) */}
            {activeTab === 'warehouse-b2b' && activeWarehouse && (
              <WarehouseB2BMarketView
                currentWarehouse={activeWarehouse}
                warehouses={warehouses}
                warehouseProducts={warehouseProducts}
                orders={orders}
                onOrderCreated={ord => showToast(`تم إرسال أمر التوريد التجاري #${ord.orderId} بنجاح!`)}
                onGoToPortal={() => navigateToTab('warehouse-portal')}
              />
            )}

            {/* Tab: الرئيسية (Home) - تظهر حصرياً عند اختيار الرئيسية فقط */}
            {activeTab === 'home' && (
              <HomeView
                currentPharmacy={currentPharmacy}
                onOpenAddOffer={handleOpenAddOffer}
                onGoToMarket={handleGoToMarket}
                onGoToWarehouseMarket={() => navigateToTab('warehouse-market')}
                onGoToCosmetics={() => navigateToTab('cosmetics')}
                onGoToMyOffers={() => navigateToTab('my-offers')}
                onGoToMyOrders={() => navigateToTab('my-orders')}
                onOpenCart={handleOpenCart}
                cartCount={cartItems.reduce((acc, curr) => acc + curr.quantity, 0)}
              />
            )}

            {/* Tab: السوق (Market) - سوق الرواكد بين الصيدليات */}
            {activeTab === 'market' && (
              <MarketplaceView
                products={products}
                currentPharmacy={currentPharmacy}
                groupedOffers={groupedOffers}
                initialCategory={marketCategoryFilter}
                onSelectProduct={prod => handleOpenProductDetails(prod)}
                onAddToCart={handleAddToCart}
                onAddToCartFromWarehouse={handleAddToCartFromWarehouse}
                onOpenAddOffer={handleOpenAddOffer}
                onGoToWarehouseMarket={() => navigateToTab('warehouse-market')}
                onGoBack={() => window.history.back()}
              />
            )}

            {/* Tab: عروضي (My Offers) */}
            {activeTab === 'my-offers' && (
              <MyOffersView
                products={products}
                currentPharmacy={currentPharmacy}
                onOpenAddOffer={handleOpenAddOffer}
                onOpenAuth={handleOpenAuth}
                onToggleStatus={prodId => {
                  store.toggleOfferStatus(prodId);
                  showToast('تم تحديث حالة العرض');
                }}
                onDeleteOffer={async prodId => {
                  await store.deleteOffer(prodId);
                  showToast('تم حذف الصنف نهائياً بنجاح');
                }}
                onUpdateOffer={(prodId, updates) => {
                  store.updateOffer(prodId, updates);
                  showToast('تم تحديث بيانات العرض');
                }}
                onGoBack={() => window.history.back()}
                onGoToSalesOrders={() => {
                  setOrdersFlowFilter('sales');
                  navigateToTab('my-orders');
                }}
              />
            )}

            {/* Tab: طلباتي (My Orders) */}
            {activeTab === 'my-orders' && (
              <MyOrdersView
                orders={orders}
                currentPharmacy={currentPharmacy}
                onOpenAuth={handleOpenAuth}
                onRetryOrgaIntegration={handleRetryOrgaIntegration}
                onGoBack={() => window.history.back()}
                initialFlowType={ordersFlowFilter}
              />
            )}

            {/* Tab: حسابي (Profile) */}
            {activeTab === 'account' && (
              <ProfileView
                currentUser={currentUser}
                currentPharmacy={currentPharmacy}
                onOpenAuth={handleOpenAuth}
                onOpenAdmin={() => {
                  if (currentUser?.role === 'admin') {
                    handleToggleAdminView();
                  }
                }}
                onLogout={handleLogout}
              />
            )}
          </>
        )}
        </Suspense>
      </main>

      {/* Mobile Bottom Navigation Bar (for pharmacies) */}
      {currentUser && (!isAdminView || currentUser?.role !== 'admin') && currentUser?.role !== 'warehouse' && (
        <BottomNav
          activeTab={activeTab}
          onChangeTab={tab => navigateToTab(tab)}
          onOpenCart={handleOpenCart}
          onOpenDrawer={handleOpenNavDrawer}
          cartCount={cartItems.reduce((acc, curr) => acc + curr.quantity, 0)}
          ordersCount={myPendingOrdersCount}
          userRole={currentUser?.role}
        />
      )}

      {/* Warehouse Bottom Navigation Bar */}
      {currentUser?.role === 'warehouse' && !isAdminView && (
        <WarehouseBottomNav
          activeTab={activeTab}
          onChangeTab={tab => navigateToTab(tab)}
          onOpenDrawer={handleOpenNavDrawer}
          pendingOrdersCount={orders.filter(o => o.warehouseId === currentUser.warehouseId && o.status === 'pending').length}
        />
      )}

      {/* Cart Drawer */}
      <Suspense fallback={null}>
      {isCartOpen && (
        <CartDrawer
          isOpen={isCartOpen}
          onClose={() => handleCloseModal(() => setIsCartOpen(false))}
          cartItems={cartItems}
          currentPharmacy={currentPharmacy}
          warehouses={warehouses}
          onUpdateQuantity={handleUpdateCartQty}
          onRemoveItem={handleRemoveCartItem}
          onClearCart={handleClearCart}
          onProceedToConfirm={() => {
            if (!currentUser) {
              handleCloseModal(() => setIsCartOpen(false));
              handleOpenAuth('login');
              showToast('لا يمكن إتمام الطلب بدون حساب. يرجى تسجيل الدخول أو إنشاء حساب صيدلية أولاً', 'error');
              return;
            }
            setIsCartOpen(false);
            handleOpenOrderConfirm();
          }}
          onInspectProduct={productId => {
            const product = products.find(p => p.productId === productId);
            if (product) {
              handleOpenProductDetails(product);
            }
          }}
        />
      )}

      {/* Order Confirmation Modal */}
      {isOrderConfirmOpen && (
        <OrderConfirmationModal
          isOpen={isOrderConfirmOpen}
          onClose={() => handleCloseModal(() => setIsOrderConfirmOpen(false))}
          cartItems={cartItems}
          buyerPharmacy={currentPharmacy}
          onConfirmOrder={handleConfirmOrder}
          onSuccess={handleOrderSuccess}
        />
      )}

      {/* Product Details Modal */}
      {selectedProductForDetails && (
        <ProductDetailsModal
          product={selectedProductForDetails}
          sellerPharmacy={store.getPharmacyById(selectedProductForDetails.sellerPharmacyId)}
          currentPharmacy={currentPharmacy}
          currentPharmacyId={currentPharmacy?.pharmacyId}
          onClose={() => handleCloseModal(() => setSelectedProductForDetails(null))}
          onAddToCart={handleAddToCart}
        />
      )}

      {/* Add Offer Modal */}
      {isAddOfferOpen && (
        <AddOfferModal
          currentPharmacy={currentPharmacy}
          onClose={() => handleCloseModal(() => setIsAddOfferOpen(false))}
          onPublishOffer={handlePublishOffer}
        />
      )}

      {/* Auth / Register Modal */}
      {isAuthModalOpen && (
        <AuthModal
          isOpen={isAuthModalOpen}
          onClose={() => handleCloseModal(() => setIsAuthModalOpen(false))}
          initialMode={authModalMode}
          onRegister={handleRegister}
          onLogin={handleLogin}
        />
      )}

      {/* 3-Bars Navigation Drawer (التنقلات في 3 شرط على اليمين) */}
      <NavigationDrawer
        isOpen={isNavDrawerOpen}
        onClose={() => handleCloseModal(() => setIsNavDrawerOpen(false))}
        activeTab={activeTab}
        onSelectTab={tab => {
          setIsNavDrawerOpen(false);
          navigateToTab(tab);
        }}
        onOpenAddOffer={handleOpenAddOffer}
        onOpenAuth={handleOpenAuth}
        onLogout={handleLogout}
        currentUser={currentUser}
        currentPharmacy={currentPharmacy}
        isAdminView={isAdminView}
        onToggleAdminView={handleToggleAdminView}
        ordersCount={myPendingOrdersCount}
        onOpenInstallModal={() => {
          setIsNavDrawerOpen(false);
          handleOpenInstallModal();
        }}
      />

      {/* PWA Install Modal with App Logo (تثبيت التطبيق على الديسك توب أو الموبايل بأيقونة لوجو التطبيق) */}
      {isInstallModalOpen && (
        <PWAInstallModal
          isOpen={isInstallModalOpen}
          onClose={() => handleCloseModal(() => setIsInstallModalOpen(false))}
        />
      )}
      </Suspense>

    </div>
  );
}
