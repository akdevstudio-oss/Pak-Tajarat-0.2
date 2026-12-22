import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronDown,
  Globe,
  Heart,
  Menu,
  PackageSearch,
  ShoppingBag,
  Smartphone,
  User as UserIcon,
  X,
  ArrowRight,
  Sun,
  Moon,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Logo } from './Logo';

export const Header: React.FC = () => {
  const {
    currentView,
    setCurrentView,
    navigateToCategory,
    navigateToProduct,
    categories,
    products,
    siteSettings,
    cartCount,
    setCartDrawerOpen,
    setAppInstallModalOpen,
    wishlistIds,
    currentUser,
    language,
    toggleLanguage,
    isDarkMode,
    toggleDarkMode,
  } = useStore();

  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [hoveredCatId, setHoveredCatId] = useState<string>('');
  const megaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (megaRef.current && !megaRef.current.contains(e.target as Node)) {
        setMegaMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileMenuOpen]);

  const activeHoveredCat =
    categories.find((c) => c.id === hoveredCatId) || categories[0] || null;

  const t = {
    products: language === 'ur' ? 'مصنوعات' : 'Products',
    about: language === 'ur' ? 'ہمارے بارے میں' : 'About Us',
    blog: language === 'ur' ? 'بلاگ' : 'Blog',
    track: language === 'ur' ? 'آرڈر ٹریک' : 'Track Order',
    contact: language === 'ur' ? 'رابطہ کریں' : 'Contact Support',
    shopNow: language === 'ur' ? 'ابھی خریدیں' : 'Shop Now',
    download: language === 'ur' ? 'ایپ ڈاؤن لوڈ' : 'Download the App',
    categories: language === 'ur' ? 'کیٹیگریز' : 'Shop by Category',
    account: language === 'ur' ? 'میرا اکاؤنٹ' : 'My Account',
    signIn: language === 'ur' ? 'لاگ ان' : 'Sign In',
    langBadge: language === 'ur' ? 'EN' : 'اردو',
  };

  return (
    <>
    <header className="sticky top-0 z-50 w-full bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md border-b border-slate-200/80 dark:border-zinc-800">
      {/* Optional Admin-Controlled Announcement Bar */}
      {siteSettings.announcementEnabled && siteSettings.announcementText && (
        <div className="bg-[#0A174E] text-white text-[11px] sm:text-xs font-medium py-1.5 px-3 text-center leading-snug">
          {siteSettings.announcementText}
        </div>
      )}

      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Brand Logo + Single-Line Navigation */}
        <div className="flex items-center gap-7 min-w-0">
          <button
            type="button"
            onClick={() => setCurrentView('home', '/')}
            className="shrink-0 focus:outline-none"
            aria-label="Pak-Tajarat Home"
          >
            <Logo
              logoType={siteSettings.logoType}
              logoImageUrl={siteSettings.logoImageUrl}
              storeName={siteSettings.storeName}
            />
          </button>

          <nav className="hidden lg:flex items-center gap-6" ref={megaRef}>
            {/* Products Mega Menu Trigger */}
            <div
              className="relative"
              onMouseEnter={() => setMegaMenuOpen(true)}
              onMouseLeave={() => setMegaMenuOpen(false)}
            >
              <button
                type="button"
                onClick={() => setMegaMenuOpen((o) => !o)}
                className={`inline-flex items-center gap-1 text-[14px] font-medium whitespace-nowrap py-2 transition-colors ${
                  currentView === 'products'
                    ? 'text-[#0F9D58] font-semibold'
                    : 'text-slate-700 dark:text-zinc-200 hover:text-[#0F9D58]'
                }`}
              >
                <span>{t.products}</span>
                <ChevronDown className={`w-4 h-4 transition-transform ${megaMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {megaMenuOpen && (
                <div className="absolute left-0 top-full pt-2 w-[740px] z-50">
                  <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-zinc-800 overflow-hidden grid grid-cols-12">
                    {/* Left Category Column */}
                    <div className="col-span-5 bg-slate-50 dark:bg-zinc-950/60 p-3 border-r border-slate-100 dark:border-zinc-800 max-h-[420px] overflow-y-auto">
                      <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Categories
                      </div>
                      {categories.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onMouseEnter={() => setHoveredCatId(cat.id)}
                          onClick={() => {
                            setMegaMenuOpen(false);
                            navigateToCategory(cat.name);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-[13.5px] font-medium transition-colors ${
                            activeHoveredCat?.id === cat.id
                              ? 'bg-white dark:bg-zinc-800 text-[#0F9D58] shadow-xs'
                              : 'text-slate-700 dark:text-zinc-300 hover:bg-white/70 dark:hover:bg-zinc-800/50'
                          }`}
                        >
                          <span className="truncate">{cat.name}</span>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {cat.productCount ?? products.filter((p) => p.category === cat.name).length}
                          </span>
                        </button>
                      ))}
                    </div>

                    {/* Right Subcategories & Featured Preview */}
                    <div className="col-span-7 p-5 flex flex-col justify-between">
                      {activeHoveredCat ? (
                        <>
                          <div>
                            <div className="flex items-center justify-between mb-3">
                              <div>
                                <h4 className="font-display font-bold text-slate-900 dark:text-white text-base">
                                  {activeHoveredCat.name}
                                </h4>
                                <p className="text-xs text-slate-500 dark:text-zinc-400 line-clamp-1">
                                  {activeHoveredCat.description}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setMegaMenuOpen(false);
                                  navigateToCategory(activeHoveredCat.name);
                                }}
                                className="text-xs font-semibold text-[#0F9D58] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                View All <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {activeHoveredCat.subcategories && activeHoveredCat.subcategories.length > 0 && (
                              <div className="grid grid-cols-2 gap-2 mb-4">
                                {activeHoveredCat.subcategories.map((sub) => (
                                  <button
                                    key={sub.id}
                                    type="button"
                                    onClick={() => {
                                      setMegaMenuOpen(false);
                                      navigateToCategory(activeHoveredCat.name, sub.name);
                                    }}
                                    className="text-left px-3 py-2 rounded-lg border border-slate-100 dark:border-zinc-800 hover:border-[#0F9D58]/40 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 transition-colors"
                                  >
                                    <div className="text-[13px] font-semibold text-slate-800 dark:text-zinc-200">
                                      {sub.name}
                                    </div>
                                    {sub.description && (
                                      <div className="text-[11px] text-slate-500 dark:text-zinc-400 truncate">
                                        {sub.description}
                                      </div>
                                    )}
                                  </button>
                                ))}
                              </div>
                            )}

                            <div className="pt-3 border-t border-slate-100 dark:border-zinc-800">
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                                Popular in {activeHoveredCat.name}
                              </div>
                              <div className="space-y-2">
                                {products
                                  .filter((p) => p.category === activeHoveredCat.name)
                                  .slice(0, 2)
                                  .map((prod) => (
                                    <button
                                      key={prod.id}
                                      type="button"
                                      onClick={() => {
                                        setMegaMenuOpen(false);
                                        navigateToProduct(prod);
                                      }}
                                      className="w-full flex items-center gap-3 p-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-zinc-800/70 transition-colors text-left"
                                    >
                                      <img
                                        src={prod.image}
                                        alt={prod.name}
                                        className="w-10 h-10 rounded-md object-cover bg-slate-100"
                                      />
                                      <div className="min-w-0 flex-1">
                                        <div className="text-xs font-semibold text-slate-800 dark:text-zinc-100 truncate">
                                          {prod.name}
                                        </div>
                                        <div className="text-xs font-bold text-[#0F9D58] tabular-nums">
                                          Rs. {prod.price.toLocaleString()}
                                        </div>
                                      </div>
                                    </button>
                                  ))}
                              </div>
                            </div>
                          </div>
                        </>
                      ) : null}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setCurrentView('about', '/about')}
              className={`text-[14px] font-medium whitespace-nowrap transition-colors ${
                currentView === 'about'
                  ? 'text-[#0F9D58] font-semibold'
                  : 'text-slate-700 dark:text-zinc-200 hover:text-[#0F9D58]'
              }`}
            >
              {t.about}
            </button>

            <button
              type="button"
              onClick={() => setCurrentView('blog', '/blog')}
              className={`text-[14px] font-medium whitespace-nowrap transition-colors ${
                currentView === 'blog' || currentView === 'blog-details'
                  ? 'text-[#0F9D58] font-semibold'
                  : 'text-slate-700 dark:text-zinc-200 hover:text-[#0F9D58]'
              }`}
            >
              {t.blog}
            </button>

            <button
              type="button"
              onClick={() => setCurrentView('track-order', '/track-order')}
              className={`inline-flex items-center gap-1.5 text-[14px] font-medium whitespace-nowrap transition-colors ${
                currentView === 'track-order'
                  ? 'text-[#0F9D58] font-semibold'
                  : 'text-slate-700 dark:text-zinc-200 hover:text-[#0F9D58]'
              }`}
            >
              <PackageSearch className="w-4 h-4" />
              <span>{t.track}</span>
            </button>

            <button
              type="button"
              onClick={() => navigateToCategory('all')}
              className="text-[14px] font-semibold text-slate-900 dark:text-white hover:text-[#0F9D58] whitespace-nowrap transition-colors"
            >
              {t.shopNow}
            </button>
          </nav>
        </div>

        {/* Right: Utility Icons, Urdu/EN Pill, Download the App CTA */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleDarkMode}
            className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
            aria-label="Toggle color theme"
          >
            {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => {
              if (currentUser) {
                setCurrentView('profile', '/profile');
              } else {
                setCurrentView('auth', '/auth');
              }
            }}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors relative"
            aria-label="Account & Wishlist"
            title={currentUser ? currentUser.fullName : 'Sign in'}
          >
            <UserIcon className="w-[18px] h-[18px]" />
            {wishlistIds.length > 0 && (
              <span className="sr-only">{wishlistIds.length} wishlist items</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
            aria-label="Open shopping cart"
          >
            <ShoppingBag className="w-[18px] h-[18px]" />
            {cartCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#0F9D58] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={toggleLanguage}
            className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-slate-200 dark:border-zinc-700 text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
          >
            <Globe className="w-3.5 h-3.5 text-slate-500" />
            <span>{t.langBadge}</span>
          </button>

          <button
            type="button"
            onClick={() => setAppInstallModalOpen(true)}
            className="hidden md:inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#7ED321] hover:bg-[#70be1b] text-slate-950 font-display font-bold text-[13px] shadow-xs transition-colors whitespace-nowrap"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>{t.download}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-800 dark:text-zinc-100 hover:bg-slate-100 dark:hover:bg-zinc-800 active:scale-95 transition-all"
            aria-label="Open mobile menu"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>

      {/* Mobile Navigation Drawer rendered outside backdrop-blur header so fixed inset-0 covers full viewport */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          className="fixed inset-0 z-[70] lg:hidden flex justify-end"
        >
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-[86vw] max-w-[340px] h-dvh bg-white dark:bg-zinc-950 shadow-2xl flex flex-col border-l border-slate-200 dark:border-zinc-800">
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-zinc-800 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setCurrentView('home', '/');
                }}
                className="focus:outline-none"
                aria-label="Pak-Tajarat Home"
              >
                <Logo
                  logoType={siteSettings.logoType}
                  logoImageUrl={siteSettings.logoImageUrl}
                  storeName={siteSettings.storeName}
                />
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close mobile menu"
                className="h-10 w-10 rounded-xl inline-flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-5">
              {/* Primary Navigation */}
              <nav className="space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigateToCategory('all');
                  }}
                  className="w-full flex items-center justify-between px-3.5 py-3 rounded-xl font-semibold text-sm text-slate-900 dark:text-white bg-emerald-50/70 dark:bg-emerald-950/30 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/50 transition-colors"
                >
                  <span>{t.products}</span>
                  <ArrowRight className="w-4 h-4 text-[#0F9D58]" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setCurrentView('track-order', '/track-order');
                  }}
                  className="w-full flex items-center gap-2.5 text-left px-3.5 py-3 rounded-xl font-medium text-sm text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-900 transition-colors"
                >
                  <PackageSearch className="w-4 h-4 text-slate-500" />
                  <span>{t.track}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setCurrentView('about', '/about');
                  }}
                  className="w-full text-left px-3.5 py-3 rounded-xl font-medium text-sm text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-900 transition-colors"
                >
                  {t.about}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setCurrentView('blog', '/blog');
                  }}
                  className="w-full text-left px-3.5 py-3 rounded-xl font-medium text-sm text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-900 transition-colors"
                >
                  {t.blog}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setCurrentView('contact', '/contact');
                  }}
                  className="w-full text-left px-3.5 py-3 rounded-xl font-medium text-sm text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-900 transition-colors"
                >
                  {t.contact}
                </button>
              </nav>

              {/* Categories List */}
              <div className="pt-4 border-t border-slate-100 dark:border-zinc-800">
                <div className="px-3.5 mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {t.categories}
                </div>
                <div className="space-y-0.5">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        navigateToCategory(cat.name);
                      }}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-900 transition-colors"
                    >
                      <span className="truncate pr-2">{cat.name}</span>
                      <span className="text-xs text-slate-400 tabular-nums shrink-0">
                        {cat.productCount ?? products.filter((p) => p.category === cat.name).length}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Pinned Bottom Actions */}
            <div className="px-4 py-4 space-y-2.5 border-t border-slate-100 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-900/50 shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setAppInstallModalOpen(true);
                }}
                className="w-full py-3 px-4 rounded-full bg-[#7ED321] hover:bg-[#70be1b] text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Smartphone className="w-4 h-4" />
                <span>{t.download}</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setCurrentView(
                      currentUser ? 'profile' : 'auth',
                      currentUser ? '/profile' : '/auth'
                    );
                  }}
                  className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs font-semibold text-slate-800 dark:text-zinc-200 flex items-center justify-center gap-1.5"
                >
                  {currentUser ? (
                    <UserIcon className="w-3.5 h-3.5" />
                  ) : (
                    <Heart className="w-3.5 h-3.5" />
                  )}
                  <span className="truncate">{currentUser ? t.account : t.signIn}</span>
                </button>
                <button
                  type="button"
                  onClick={toggleLanguage}
                  className="h-10 px-3.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs font-semibold text-slate-800 dark:text-zinc-200 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Globe className="w-3.5 h-3.5 text-slate-500" />
                  <span>{t.langBadge}</span>
                </button>
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  aria-label="Toggle color theme"
                  className="h-10 w-10 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-slate-700 dark:text-zinc-200 inline-flex items-center justify-center shrink-0"
                >
                  {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
