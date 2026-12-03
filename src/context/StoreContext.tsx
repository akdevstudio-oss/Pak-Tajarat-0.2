import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ActiveView,
  AppNotification,
  BlogPost,
  BrandItem,
  CartItem,
  CategoryItem,
  Coupon,
  HeroBanner,
  HomepageSection,
  Order,
  Product,
  ProductVariant,
  Review,
  SiteSettings,
  StaticPage,
  User,
} from '../shared/types';
import { apiRequest, clearInMemoryAuthToken, setInMemoryAuthToken } from '../services/api';

const DEFAULT_SETTINGS: SiteSettings = {
  storeName: 'Pak-Tajarat',
  tagline: 'Everything you love, delivered across Pakistan',
  logoType: 'vector',
  logoImageUrl: '',
  faviconUrl: '/favicon.ico',
  contactPhone: '0326-1604808',
  whatsappNumber: '923261604808',
  contactEmail: 'support@paktajarat.pk',
  address: 'Blue Area, Sector F-6, Islamabad, Pakistan',
  currency: 'PKR',
  shippingFee: 199,
  freeShippingThreshold: 2999,
  codEnabled: true,
  announcementEnabled: false,
  announcementText: 'Free nationwide Cash on Delivery on orders above Rs. 2,999 — Use code PAK10!',
  heroBadgeText: 'Cash on delivery · 7-day returns · No minimum order',
  heroHeadline: 'Everything you love, delivered across Pakistan',
  heroSubheadline:
    'Quality electronics, embroidered fashion, kitchenware, and daily essentials — direct from Pak-Tajarat with nationwide Cash on Delivery.',
  heroTrendingTags: ['Smartwatches', 'Lawn Suits', 'Wireless Earbuds', 'Dinnerware'],
  seoTitle: 'Pak-Tajarat | Everything You Love, Delivered Across Pakistan',
  seoDescription:
    'Shop quality electronics, embroidered fashion, home & kitchen, and skincare with nationwide Cash on Delivery across Pakistan.',
  seoKeywords: 'Pak-Tajarat, online shopping Pakistan, Cash on Delivery, Pakistani e-commerce',
  footerAbout:
    "Pakistan's trusted single-vendor online store delivering verified electronics, fashion, home & kitchenware, and skincare with Cash on Delivery nationwide.",
};

export interface StoreContextValue {
  // Navigation & UI
  currentView: ActiveView;
  setCurrentView: (view: ActiveView, pathOverride?: string) => void;
  navigateToProduct: (productOrSlug: Product | string) => void;
  navigateToCategory: (categorySlugOrName: string, subcategorySlugOrName?: string) => void;
  navigateToBlog: (postOrSlug: BlogPost | string) => void;
  language: 'en' | 'ur';
  toggleLanguage: () => void;
  isDarkMode: boolean;
  toggleDarkMode: () => void;
  isCartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  isAppInstallModalOpen: boolean;
  setAppInstallModalOpen: (open: boolean) => void;
  quickViewProduct: Product | null;
  setQuickViewProduct: (product: Product | null) => void;
  zoomImageUrl: string | null;
  setZoomImageUrl: (url: string | null) => void;
  notifications: AppNotification[];
  notify: (title: string, message: string, type?: 'info' | 'success' | 'warning') => void;
  markNotificationRead: (id: string) => void;

  // Storefront data
  isLoadingStorefront: boolean;
  refreshStorefront: () => Promise<void>;
  products: Product[];
  categories: CategoryItem[];
  brands: BrandItem[];
  banners: HeroBanner[];
  homepageSections: HomepageSection[];
  siteSettings: SiteSettings;
  staticPages: StaticPage[];
  blogs: BlogPost[];
  reviews: Review[];

  // Active filters & selection
  selectedProduct: Product | null;
  selectedBlog: BlogPost | null;
  activeCategoryFilter: string;
  setActiveCategoryFilter: (cat: string) => void;
  activeSubcategoryFilter: string;
  setActiveSubcategoryFilter: (sub: string) => void;
  activeProductFilterTag: string;
  setActiveProductFilterTag: (tag: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  recentlyViewedIds: string[];
  lastPlacedOrder: Order | null;
  setLastPlacedOrder: (order: Order | null) => void;

  // Cart & Checkout
  cart: CartItem[];
  addToCart: (product: Product, quantity?: number, variant?: ProductVariant) => void;
  removeFromCart: (productId: string, variantId?: string) => void;
  updateCartQuantity: (productId: string, quantity: number, variantId?: string) => void;
  clearCart: () => void;
  activeCoupon: Coupon | null;
  couponDiscount: number;
  applyCoupon: (code: string) => Promise<{ ok: boolean; message: string }>;
  removeCoupon: () => void;
  cartSubtotal: number;
  cartShipping: number;
  cartTotal: number;
  cartCount: number;

  // Auth & Account
  currentUser: User | null;
  isAuthLoading: boolean;
  loginCustomer: (email: string, password: string) => Promise<void>;
  registerCustomer: (data: { fullName: string; email: string; phone?: string; password: string }) => Promise<void>;
  loginAdmin: (email: string, password: string) => Promise<User>;
  claimFirstAdmin: (data: { fullName: string; email: string; password: string }) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  wishlistIds: string[];
  toggleWishlist: (productId: string) => Promise<void>;
  customerOrders: Order[];
  refreshCustomerOrders: () => Promise<void>;
  activeDashboardTab: string;
  setActiveDashboardTab: (tab: string) => void;
  addReview: (productId: string, rating: number, comment: string, userName?: string) => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

function resolveInitialRoute(): {
  view: ActiveView;
  category?: string;
  filter?: string;
  search?: string;
  productSlug?: string;
  blogSlug?: string;
} {
  if (typeof window === 'undefined') return { view: 'home' };
  const path = window.location.pathname.toLowerCase().replace(/\/$/, '') || '/';
  const params = new URLSearchParams(window.location.search);

  if (path === '/admin' || path === '/pkadmin' || path === '/admin/login') return { view: 'admin-login' };
  if (path === '/admin/dashboard' || path === '/pkadmin/dashboard') return { view: 'admin-dashboard' };
  if (path === '/cart') return { view: 'cart' };
  if (path === '/checkout') return { view: 'checkout' };
  if (path === '/track-order') return { view: 'track-order' };
  if (path === '/auth' || path === '/login' || path === '/signup') return { view: 'auth' };
  if (path === '/profile' || path === '/account' || path === '/my-account') return { view: 'profile' };
  if (path === '/about') return { view: 'about' };
  if (path === '/contact') return { view: 'contact' };
  if (path === '/privacy') return { view: 'privacy' };
  if (path === '/terms') return { view: 'terms' };
  if (path === '/refund') return { view: 'refund' };
  if (path === '/faq') return { view: 'faq' };
  if (path === '/blog') return { view: 'blog' };
  if (path.startsWith('/blog/')) return { view: 'blog-details', blogSlug: path.replace('/blog/', '') };
  if (path.startsWith('/category/')) return { view: 'products', category: path.replace('/category/', '') };
  if (path.startsWith('/products/')) return { view: 'product-details', productSlug: path.replace('/products/', '') };
  if (path === '/products') {
    return {
      view: 'products',
      category: params.get('category') || 'all',
      filter: params.get('filter') || '',
      search: params.get('q') || '',
    };
  }
  return { view: 'home' };
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialRoute = useMemo(() => resolveInitialRoute(), []);

  const [currentView, setViewState] = useState<ActiveView>(initialRoute.view);
  const [language, setLanguage] = useState<'en' | 'ur'>(() => {
    try {
      return localStorage.getItem('pt_lang') === 'ur' ? 'ur' : 'en';
    } catch {
      return 'en';
    }
  });
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('pt_dark') === 'true';
    } catch {
      return false;
    }
  });
  const [isCartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [isAppInstallModalOpen, setAppInstallModalOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const [isLoadingStorefront, setIsLoadingStorefront] = useState(true);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [brands, setBrands] = useState<BrandItem[]>([]);
  const [banners, setBanners] = useState<HeroBanner[]>([]);
  const [homepageSections, setHomepageSections] = useState<HomepageSection[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [staticPages, setStaticPages] = useState<StaticPage[]>([]);
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedBlog, setSelectedBlog] = useState<BlogPost | null>(null);
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>(initialRoute.category || 'all');
  const [activeSubcategoryFilter, setActiveSubcategoryFilter] = useState<string>('');
  const [activeProductFilterTag, setActiveProductFilterTag] = useState<string>(initialRoute.filter || '');
  const [searchQuery, setSearchQuery] = useState<string>(initialRoute.search || '');
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('pt_recently_viewed') || '[]');
    } catch {
      return [];
    }
  });
  const [lastPlacedOrder, setLastPlacedOrder] = useState<Order | null>(null);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('pt_cart_items') || '[]');
    } catch {
      return [];
    }
  });
  const [activeCoupon, setActiveCoupon] = useState<Coupon | null>(null);
  const [couponDiscount, setCouponDiscount] = useState<number>(0);

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [guestWishlist, setGuestWishlist] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('pt_wishlist') || '[]');
    } catch {
      return [];
    }
  });
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [activeDashboardTab, setActiveDashboardTab] = useState<string>('profile');

  // Apply dark mode class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDarkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('pt_dark', String(isDarkMode));
    } catch {}
  }, [isDarkMode]);

  const toggleDarkMode = useCallback(() => setIsDarkMode((d) => !d), []);

  const toggleLanguage = useCallback(() => {
    setLanguage((prev) => {
      const next = prev === 'en' ? 'ur' : 'en';
      try {
        localStorage.setItem('pt_lang', next);
      } catch {}
      return next;
    });
  }, []);

  const notify = useCallback((title: string, message: string, type: 'info' | 'success' | 'warning' = 'success') => {
    const id = `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setNotifications((prev) => [{ id, title, message, type, read: false, date: new Date().toISOString() }, ...prev]);
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const setCurrentView = useCallback((view: ActiveView, pathOverride?: string) => {
    setViewState(view);
    if (typeof window !== 'undefined') {
      const pathMap: Record<ActiveView, string> = {
        home: '/',
        products: '/products',
        'product-details': '/products',
        cart: '/cart',
        checkout: '/checkout',
        'track-order': '/track-order',
        contact: '/contact',
        about: '/about',
        privacy: '/privacy',
        terms: '/terms',
        refund: '/refund',
        faq: '/faq',
        auth: '/auth',
        profile: '/profile',
        'admin-dashboard': '/admin/dashboard',
        'admin-login': '/admin',
        blog: '/blog',
        'blog-details': '/blog',
        'not-found': '/404',
        error: '/500',
      };
      const nextUrl = pathOverride || pathMap[view] || '/';
      if (window.location.pathname + window.location.search !== nextUrl) {
        window.history.pushState({ view }, '', nextUrl);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const refreshStorefront = useCallback(async () => {
    try {
      const data = await apiRequest<any>('/api/storefront');
      setProducts(data.products || []);
      setCategories(data.categories || []);
      setBrands(data.brands || []);
      setBanners(data.banners || []);
      setHomepageSections(data.homepageSections || []);
      if (data.siteSettings) setSiteSettings(data.siteSettings);
      setStaticPages(data.staticPages || []);
      setBlogs(data.blogs || []);
      setReviews(data.reviews || []);

      // Resolve initial deep-linked product or blog if opened directly via URL
      if (initialRoute.productSlug && !selectedProduct) {
        const found = (data.products || []).find(
          (p: Product) => p.slug === initialRoute.productSlug || p.id === initialRoute.productSlug
        );
        if (found) setSelectedProduct(found);
      }
      if (initialRoute.blogSlug && !selectedBlog) {
        const foundBlog = (data.blogs || []).find(
          (b: BlogPost) => b.slug === initialRoute.blogSlug || b.id === initialRoute.blogSlug
        );
        if (foundBlog) setSelectedBlog(foundBlog);
      }
    } catch (err) {
      console.error('Failed to load storefront:', err);
    } finally {
      setIsLoadingStorefront(false);
    }
  }, [initialRoute.blogSlug, initialRoute.productSlug, selectedBlog, selectedProduct]);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiRequest<{ user: User | null }>('/api/auth/me');
      setCurrentUser(res.user);
      if (res.user) {
        const ordRes = await apiRequest<{ orders: Order[] }>('/api/customer/orders').catch(() => ({ orders: [] }));
        setCustomerOrders(ordRes.orders || []);
      } else {
        setCustomerOrders([]);
      }
    } catch {
      setCurrentUser(null);
    } finally {
      setIsAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshStorefront();
    refreshUser();
  }, [refreshStorefront, refreshUser]);

  // Listen to browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      const resolved = resolveInitialRoute();
      setViewState(resolved.view);
      if (resolved.category) setActiveCategoryFilter(resolved.category);
      if (resolved.filter !== undefined) setActiveProductFilterTag(resolved.filter);
      if (resolved.search !== undefined) setSearchQuery(resolved.search);
      if (resolved.productSlug) {
        const found = products.find((p) => p.slug === resolved.productSlug || p.id === resolved.productSlug);
        if (found) setSelectedProduct(found);
      }
      if (resolved.blogSlug) {
        const found = blogs.find((b) => b.slug === resolved.blogSlug || b.id === resolved.blogSlug);
        if (found) setSelectedBlog(found);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [blogs, products]);

  // Update dynamic document title & meta description for SEO
  useEffect(() => {
    if (currentView === 'product-details' && selectedProduct) {
      document.title = selectedProduct.seoTitle || `${selectedProduct.name} | ${siteSettings.storeName}`;
    } else if (currentView === 'admin-dashboard' || currentView === 'admin-login') {
      document.title = `Admin Console | ${siteSettings.storeName}`;
    } else {
      document.title = siteSettings.seoTitle || `${siteSettings.storeName} | ${siteSettings.tagline}`;
    }
  }, [currentView, selectedProduct, siteSettings]);

  // Apply the administrator-selected favicon across browser tab icon links.
  useEffect(() => {
    const faviconUrl = siteSettings.faviconUrl || '/favicon.svg';
    const iconLinks = document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]');
    iconLinks.forEach((link) => {
      link.href = faviconUrl;
      const faviconPath = faviconUrl.split('?')[0].toLowerCase();
      if (faviconPath.endsWith('.svg')) link.type = 'image/svg+xml';
      else if (faviconPath.endsWith('.png')) link.type = 'image/png';
      else if (faviconPath.endsWith('.webp')) link.type = 'image/webp';
      else if (faviconPath.endsWith('.jpg') || faviconPath.endsWith('.jpeg')) link.type = 'image/jpeg';
      else link.type = 'image/x-icon';
    });
  }, [siteSettings.faviconUrl]);

  // Persist cart to localStorage and sync asynchronously to backend
  useEffect(() => {
    try {
      localStorage.setItem('pt_cart_items', JSON.stringify(cart));
    } catch {}
    const payloadItems = cart.map((c) => ({
      productId: c.product.id,
      quantity: c.quantity,
      variantId: c.variantId || '',
    }));
    apiRequest('/api/cart', {
      method: 'PUT',
      body: JSON.stringify({ items: payloadItems, couponCode: activeCoupon?.code || '' }),
    }).catch(() => undefined);
  }, [cart, activeCoupon]);

  const navigateToProduct = useCallback(
    (productOrSlug: Product | string) => {
      const target =
        typeof productOrSlug === 'string'
          ? products.find((p) => p.id === productOrSlug || p.slug === productOrSlug) || null
          : productOrSlug;
      if (!target) return;
      setSelectedProduct(target);
      setRecentlyViewedIds((prev) => {
        const next = [target.id, ...prev.filter((id) => id !== target.id)].slice(0, 8);
        try {
          localStorage.setItem('pt_recently_viewed', JSON.stringify(next));
        } catch {}
        return next;
      });
      setCurrentView('product-details', `/products/${target.slug || target.id}`);
    },
    [products, setCurrentView]
  );

  const navigateToCategory = useCallback(
    (categorySlugOrName: string, subcategorySlugOrName = '') => {
      setActiveCategoryFilter(categorySlugOrName || 'all');
      setActiveSubcategoryFilter(subcategorySlugOrName);
      setActiveProductFilterTag('');
      const path =
        categorySlugOrName && categorySlugOrName !== 'all'
          ? `/category/${categorySlugOrName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
          : '/products';
      setCurrentView('products', path);
    },
    [setCurrentView]
  );

  const navigateToBlog = useCallback(
    (postOrSlug: BlogPost | string) => {
      const target =
        typeof postOrSlug === 'string'
          ? blogs.find((b) => b.slug === postOrSlug || b.id === postOrSlug) || null
          : postOrSlug;
      if (!target) return;
      setSelectedBlog(target);
      setCurrentView('blog-details', `/blog/${target.slug}`);
    },
    [blogs, setCurrentView]
  );

  const addToCart = useCallback(
    (product: Product, quantity = 1, variant?: ProductVariant) => {
      const available = variant ? variant.stock : product.stock;
      if (available <= 0) {
        notify('Out of stock', `${product.name} is currently out of stock.`, 'warning');
        return;
      }
      setCart((prev) => {
        const idx = prev.findIndex(
          (item) => item.product.id === product.id && (item.variantId || '') === (variant?.id || '')
        );
        if (idx !== -1) {
          const next = [...prev];
          const updatedQty = Math.min(available, next[idx].quantity + quantity);
          next[idx] = { ...next[idx], quantity: updatedQty };
          return next;
        }
        return [
          ...prev,
          {
            product,
            quantity: Math.min(available, quantity),
            variantId: variant?.id,
            variantLabel: variant?.name,
          },
        ];
      });
      notify('Added to cart', `${product.name} added to your shopping bag.`, 'success');
      setCartDrawerOpen(true);
    },
    [notify]
  );

  const removeFromCart = useCallback((productId: string, variantId = '') => {
    setCart((prev) =>
      prev.filter((item) => !(item.product.id === productId && (item.variantId || '') === variantId))
    );
  }, []);

  const updateCartQuantity = useCallback((productId: string, quantity: number, variantId = '') => {
    if (quantity <= 0) {
      setCart((prev) =>
        prev.filter((item) => !(item.product.id === productId && (item.variantId || '') === variantId))
      );
      return;
    }
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id === productId && (item.variantId || '') === variantId) {
          const matchedVariant = item.product.variants?.find((v) => v.id === item.variantId);
          const maxStock = matchedVariant ? matchedVariant.stock : item.product.stock;
          return { ...item, quantity: Math.min(maxStock || 50, quantity) };
        }
        return item;
      })
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setActiveCoupon(null);
    setCouponDiscount(0);
  }, []);

  const cartSubtotal = useMemo(() => {
    return cart.reduce((sum, item) => {
      const variant = item.product.variants?.find((v) => v.id === item.variantId);
      const unitPrice = variant?.price ?? item.product.price;
      return sum + unitPrice * item.quantity;
    }, 0);
  }, [cart]);

  const cartShipping = useMemo(() => {
    if (cart.length === 0) return 0;
    return cartSubtotal >= (siteSettings.freeShippingThreshold || 2999)
      ? 0
      : siteSettings.shippingFee ?? 199;
  }, [cart.length, cartSubtotal, siteSettings]);

  const applyCoupon = useCallback(
    async (code: string) => {
      try {
        const res = await apiRequest<{ valid: boolean; coupon?: Coupon; discount?: number; message?: string }>(
          '/api/coupons/validate',
          {
            method: 'POST',
            body: JSON.stringify({ code, subtotal: cartSubtotal }),
          }
        );
        if (!res.valid || !res.coupon) {
          return { ok: false, message: res.message || 'Invalid coupon code.' };
        }
        setActiveCoupon(res.coupon);
        setCouponDiscount(res.discount || 0);
        return { ok: true, message: `Coupon ${res.coupon.code} applied (-Rs. ${(res.discount || 0).toLocaleString()}).` };
      } catch (err: any) {
        return { ok: false, message: err?.message || 'Unable to apply coupon.' };
      }
    },
    [cartSubtotal]
  );

  // Recompute coupon discount cleanly if cartSubtotal changes
  useEffect(() => {
    if (!activeCoupon) {
      setCouponDiscount(0);
      return;
    }
    if (activeCoupon.minSpend && cartSubtotal < activeCoupon.minSpend) {
      setCouponDiscount(0);
      return;
    }
    let disc =
      activeCoupon.discountType === 'percentage'
        ? Math.round((cartSubtotal * activeCoupon.discountValue) / 100)
        : Math.round(activeCoupon.discountValue);
    if (activeCoupon.maxDiscount && activeCoupon.maxDiscount > 0) {
      disc = Math.min(disc, activeCoupon.maxDiscount);
    }
    setCouponDiscount(Math.min(disc, cartSubtotal));
  }, [activeCoupon, cartSubtotal]);

  const removeCoupon = useCallback(() => {
    setActiveCoupon(null);
    setCouponDiscount(0);
  }, []);

  const cartTotal = useMemo(
    () => Math.max(0, cartSubtotal - couponDiscount + cartShipping),
    [cartSubtotal, couponDiscount, cartShipping]
  );

  const cartCount = useMemo(() => cart.reduce((acc, item) => acc + item.quantity, 0), [cart]);

  // Auth Actions
  const loginCustomer = useCallback(
    async (email: string, password: string) => {
      const res = await apiRequest<{ user: User; token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setInMemoryAuthToken(res.token);
      setCurrentUser(res.user);
      const ordRes = await apiRequest<{ orders: Order[] }>('/api/customer/orders').catch(() => ({ orders: [] }));
      setCustomerOrders(ordRes.orders || []);
      notify('Welcome back', `Signed in as ${res.user.fullName}.`, 'success');
    },
    [notify]
  );

  const registerCustomer = useCallback(
    async (data: { fullName: string; email: string; phone?: string; password: string }) => {
      const res = await apiRequest<{ user: User; token: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      setInMemoryAuthToken(res.token);
      setCurrentUser(res.user);
      notify('Account created', `Welcome to Pak-Tajarat, ${res.user.fullName}!`, 'success');
    },
    [notify]
  );

  const loginAdmin = useCallback(
    async (email: string, password: string) => {
      const res = await apiRequest<{ user: User; token: string }>('/api/auth/admin-login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setInMemoryAuthToken(res.token);
      setCurrentUser(res.user);
      notify('Admin session active', `Signed in as ${res.user.role}.`, 'success');
      return res.user;
    },
    [notify]
  );

  const claimFirstAdmin = useCallback(
    async (data: { fullName: string; email: string; password: string }) => {
      const res = await apiRequest<{ user: User; token: string }>('/api/auth/claim-admin', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      setInMemoryAuthToken(res.token);
      setCurrentUser(res.user);
      notify('Super Admin initialized', 'Storefront admin access has been secured.', 'success');
      return res.user;
    },
    [notify]
  );

  const logout = useCallback(async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    clearInMemoryAuthToken();
    setCurrentUser(null);
    setCustomerOrders([]);
    notify('Signed out', 'You have been signed out safely.', 'info');
    setCurrentView('home');
  }, [notify, setCurrentView]);

  const wishlistIds = useMemo(
    () => (currentUser ? currentUser.wishlist || [] : guestWishlist),
    [currentUser, guestWishlist]
  );

  const toggleWishlist = useCallback(
    async (productId: string) => {
      const next = wishlistIds.includes(productId)
        ? wishlistIds.filter((id) => id !== productId)
        : [productId, ...wishlistIds];

      if (currentUser) {
        setCurrentUser({ ...currentUser, wishlist: next });
        await apiRequest('/api/customer/wishlist', {
          method: 'PUT',
          body: JSON.stringify({ wishlist: next }),
        }).catch(() => undefined);
      } else {
        setGuestWishlist(next);
        try {
          localStorage.setItem('pt_wishlist', JSON.stringify(next));
        } catch {}
      }
      notify(
        wishlistIds.includes(productId) ? 'Removed from wishlist' : 'Saved to wishlist',
        wishlistIds.includes(productId) ? 'Item removed from your saved items.' : 'Item saved to your wishlist.',
        'info'
      );
    },
    [currentUser, notify, wishlistIds]
  );

  const refreshCustomerOrders = useCallback(async () => {
    if (!currentUser) return;
    const res = await apiRequest<{ orders: Order[] }>('/api/customer/orders');
    setCustomerOrders(res.orders || []);
  }, [currentUser]);

  const addReview = useCallback(
    async (productId: string, rating: number, comment: string, userName?: string) => {
      const res = await apiRequest<{ review: Review }>(`/api/products/${productId}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          rating,
          comment,
          userName: currentUser?.fullName || userName || 'Verified Shopper',
          userEmail: currentUser?.email || '',
        }),
      });
      setReviews((prev) => [res.review, ...prev]);
      await refreshStorefront();
      notify('Review submitted', 'Thank you for sharing your feedback!', 'success');
    },
    [currentUser, notify, refreshStorefront]
  );

  const value: StoreContextValue = {
    currentView,
    setCurrentView,
    navigateToProduct,
    navigateToCategory,
    navigateToBlog,
    language,
    toggleLanguage,
    isDarkMode,
    toggleDarkMode,
    isCartDrawerOpen,
    setCartDrawerOpen,
    isAppInstallModalOpen,
    setAppInstallModalOpen,
    quickViewProduct,
    setQuickViewProduct,
    zoomImageUrl,
    setZoomImageUrl,
    notifications,
    notify,
    markNotificationRead,
    isLoadingStorefront,
    refreshStorefront,
    products,
    categories,
    brands,
    banners,
    homepageSections,
    siteSettings,
    staticPages,
    blogs,
    reviews,
    selectedProduct,
    selectedBlog,
    activeCategoryFilter,
    setActiveCategoryFilter,
    activeSubcategoryFilter,
    setActiveSubcategoryFilter,
    activeProductFilterTag,
    setActiveProductFilterTag,
    searchQuery,
    setSearchQuery,
    recentlyViewedIds,
    lastPlacedOrder,
    setLastPlacedOrder,
    cart,
    addToCart,
    removeFromCart,
    updateCartQuantity,
    clearCart,
    activeCoupon,
    couponDiscount,
    applyCoupon,
    removeCoupon,
    cartSubtotal,
    cartShipping,
    cartTotal,
    cartCount,
    currentUser,
    isAuthLoading,
    loginCustomer,
    registerCustomer,
    loginAdmin,
    claimFirstAdmin,
    logout,
    refreshUser,
    wishlistIds,
    toggleWishlist,
    customerOrders,
    refreshCustomerOrders,
    activeDashboardTab,
    setActiveDashboardTab,
    addReview,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
