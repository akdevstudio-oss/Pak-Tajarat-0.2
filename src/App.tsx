import React, { Component, ErrorInfo, ReactNode } from 'react';
import { Bell, X } from 'lucide-react';
import { Analytics } from '@vercel/analytics/react';
import { StoreProvider, useStore } from './context/StoreContext';
import { reportClientError } from './services/errorReporter';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { AppInstallModal } from './components/AppInstallModal';
import { QuickViewModal } from './components/QuickViewModal';
import { ImageZoomModal } from './components/ImageZoomModal';
import { PageSkeletonLoader } from './components/PageSkeletonLoader';
import { HomeView } from './pages/HomeView';

const ProductsView = React.lazy(() => import('./pages/ProductsView').then((m) => ({ default: m.ProductsView })));
const ProductDetailsView = React.lazy(() =>
  import('./pages/ProductDetailsView').then((m) => ({ default: m.ProductDetailsView }))
);
const CartView = React.lazy(() => import('./pages/CartView').then((m) => ({ default: m.CartView })));
const CheckoutView = React.lazy(() => import('./pages/CheckoutView').then((m) => ({ default: m.CheckoutView })));
const TrackOrderView = React.lazy(() => import('./pages/TrackOrderView').then((m) => ({ default: m.TrackOrderView })));
const AuthView = React.lazy(() => import('./pages/AuthView').then((m) => ({ default: m.AuthView })));
const UserDashboardView = React.lazy(() =>
  import('./pages/UserDashboardView').then((m) => ({ default: m.UserDashboardView }))
);
const AdminDashboardView = React.lazy(() =>
  import('./pages/AdminDashboardView').then((m) => ({ default: m.AdminDashboardView }))
);
const AdminLoginView = React.lazy(() =>
  import('./pages/AdminLoginView').then((m) => ({ default: m.AdminLoginView }))
);
const DeveloperLoginView = React.lazy(() =>
  import('./pages/DeveloperLoginView').then((m) => ({ default: m.DeveloperLoginView }))
);
const DeveloperConsoleView = React.lazy(() =>
  import('./pages/DeveloperConsoleView').then((m) => ({ default: m.DeveloperConsoleView }))
);
const AboutView = React.lazy(() => import('./pages/AboutView').then((m) => ({ default: m.AboutView })));
const ContactView = React.lazy(() => import('./pages/ContactView').then((m) => ({ default: m.ContactView })));
const BlogView = React.lazy(() => import('./pages/BlogView').then((m) => ({ default: m.BlogView })));
const BlogDetailsView = React.lazy(() =>
  import('./pages/BlogDetailsView').then((m) => ({ default: m.BlogDetailsView }))
);
const PrivacyView = React.lazy(() => import('./pages/PolicyViews').then((m) => ({ default: m.PrivacyView })));
const TermsView = React.lazy(() => import('./pages/PolicyViews').then((m) => ({ default: m.TermsView })));
const RefundView = React.lazy(() => import('./pages/PolicyViews').then((m) => ({ default: m.RefundView })));
const FaqView = React.lazy(() => import('./pages/PolicyViews').then((m) => ({ default: m.FaqView })));
const NotFoundView = React.lazy(() => import('./pages/ErrorViews').then((m) => ({ default: m.NotFoundView })));
const InternalServerErrorView = React.lazy(() =>
  import('./pages/ErrorViews').then((m) => ({ default: m.InternalServerErrorView }))
);

const AppContent: React.FC = () => {
  const { currentView, notifications, markNotificationRead, currentUser } = useStore();
  const [visibleToasts, setVisibleToasts] = React.useState<string[]>([]);
  const shownRef = React.useRef<Set<string>>(new Set());

  React.useEffect(() => {
    const fresh = notifications.filter((n) => !n.read && !shownRef.current.has(n.id));
    if (fresh.length === 0) return;
    const ids = fresh.map((n) => {
      shownRef.current.add(n.id);
      return n.id;
    });
    setVisibleToasts((prev) => [...prev, ...ids]);
    ids.forEach((id) => {
      setTimeout(() => {
        setVisibleToasts((prev) => prev.filter((t) => t !== id));
      }, 3200);
    });
  }, [notifications]);

  // Isolated Developer Console Shell (/21360)
  if (currentView === 'dev-login' || currentView === 'dev-dashboard') {
    return (
      <React.Suspense fallback={<PageSkeletonLoader />}>
        {currentView === 'dev-dashboard' ? <DeveloperConsoleView /> : <DeveloperLoginView />}
      </React.Suspense>
    );
  }

  // Isolated Admin Shell
  if (currentView === 'admin-login' || currentView === 'admin-dashboard') {
    const isAdmin = currentUser && ['Super Admin', 'Admin', 'Staff'].includes(currentUser.role);
    return (
      <React.Suspense fallback={<PageSkeletonLoader />}>
        {currentView === 'admin-dashboard' && isAdmin ? <AdminDashboardView /> : <AdminLoginView />}
      </React.Suspense>
    );
  }

  const renderView = () => {
    switch (currentView) {
      case 'home':
        return <HomeView />;
      case 'products':
        return <ProductsView />;
      case 'product-details':
        return <ProductDetailsView />;
      case 'cart':
        return <CartView />;
      case 'checkout':
        return <CheckoutView />;
      case 'track-order':
        return <TrackOrderView />;
      case 'auth':
        return <AuthView />;
      case 'profile':
        return <UserDashboardView />;
      case 'about':
        return <AboutView />;
      case 'contact':
        return <ContactView />;
      case 'blog':
        return <BlogView />;
      case 'blog-details':
        return <BlogDetailsView />;
      case 'privacy':
        return <PrivacyView />;
      case 'terms':
        return <TermsView />;
      case 'refund':
        return <RefundView />;
      case 'faq':
        return <FaqView />;
      case 'error':
        return <InternalServerErrorView />;
      default:
        return <NotFoundView />;
    }
  };

  const activeToasts = notifications.filter((n) => !n.read && visibleToasts.includes(n.id));

  return (
    <div className="min-h-screen bg-white dark:bg-zinc-950 text-slate-900 dark:text-zinc-100 flex flex-col overflow-x-clip">
      <Header />

      <main className="flex-1 w-full">
        <React.Suspense fallback={<PageSkeletonLoader />}>{renderView()}</React.Suspense>
      </main>

      <Footer />
      <CartDrawer />
      <AppInstallModal />
      <QuickViewModal />
      <ImageZoomModal />

      {/* Toast Notifications */}
      <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:bottom-5 z-[60] space-y-2.5 sm:max-w-sm sm:w-full pointer-events-none">
        {activeToasts.slice(0, 3).map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-3.5 shadow-xl flex items-start gap-3 text-xs"
          >
            <div
              className={`p-1.5 rounded-xl text-white shrink-0 ${
                toast.type === 'success'
                  ? 'bg-[#0F9D58]'
                  : toast.type === 'warning'
                  ? 'bg-amber-500'
                  : 'bg-blue-500'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-bold text-slate-900 dark:text-white truncate">{toast.title}</div>
              <div className="text-slate-500 dark:text-zinc-400 line-clamp-2">{toast.message}</div>
            </div>
            <button
              type="button"
              onClick={() => markNotificationRead(toast.id)}
              className="text-slate-400 hover:text-slate-600 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[App ErrorBoundary]:', error, errorInfo);
    reportClientError({
      source: 'frontend',
      severity: 'critical',
      message: error?.message || 'React UI crash caught by ErrorBoundary',
      stack: `${error?.stack || ''}\n${errorInfo?.componentStack || ''}`,
      component: 'ErrorBoundary',
      route: typeof window !== 'undefined' ? window.location.pathname : '/',
    });
  }

  resetError = () => {
    (this as any).setState({ hasError: false, error: null });
  };

  render() {
    const self = this as any;
    if (self.state.hasError) {
      return (
        <div className="min-h-screen bg-white dark:bg-zinc-950 flex flex-col">
          <Header />
          <div className="flex-1 flex items-center justify-center p-6">
            <InternalServerErrorView
              error={self.state.error || undefined}
              resetError={this.resetError}
            />
          </div>
          <Footer />
        </div>
      );
    }
    return self.props.children;
  }
}

export default function App() {
  return (
    <StoreProvider>
      <ErrorBoundary>
        <AppContent />
      </ErrorBoundary>
      <Analytics />
    </StoreProvider>
  );
}
