import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Banknote,
  ChevronLeft,
  ChevronRight,
  Factory,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { apiRequest } from '../services/api';

interface HeroSlide {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  image: string;
  floatingTag: string;
  ctaText: string;
  action: () => void;
  secondaryText?: string;
  secondaryAction?: () => void;
}

export const HomeView: React.FC = () => {
  const {
    products,
    categories,
    banners,
    homepageSections,
    siteSettings,
    reviews,
    language,
    setSearchQuery,
    setActiveCategoryFilter,
    setActiveProductFilterTag,
    setCurrentView,
    navigateToCategory,
    navigateToProduct,
  } = useStore();

  const [heroSearch, setHeroSearch] = useState('');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    const trimmed = heroSearch.trim();
    if (!trimmed) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await apiRequest<{ suggestions: any[] }>(
          `/api/products/search?q=${encodeURIComponent(trimmed)}`
        );
        setSuggestions(res.suggestions || []);
      } catch {
        const local = products
          .filter((p) =>
            `${p.name} ${p.category} ${p.brand || ''}`.toLowerCase().includes(trimmed.toLowerCase())
          )
          .slice(0, 6);
        setSuggestions(local);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [heroSearch, products]);

  const handleHeroSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowDropdown(false);
    setSearchQuery(heroSearch.trim());
    setActiveCategoryFilter('all');
    setActiveProductFilterTag('');
    setCurrentView('products', heroSearch.trim() ? `/products?q=${encodeURIComponent(heroSearch.trim())}` : '/products');
  };

  const handleFilterNavigate = (filterTag: string) => {
    setSearchQuery('');
    setActiveCategoryFilter('all');
    setActiveProductFilterTag(filterTag);
    setCurrentView('products', `/products?filter=${filterTag}`);
  };

  const handleBannerLink = (link?: string) => {
    if (!link) {
      handleFilterNavigate('deals');
      return;
    }
    if (link.includes('category=')) {
      const cat = new URLSearchParams(link.split('?')[1] || '').get('category');
      if (cat) {
        const match = categories.find((c) => c.slug === cat || c.name.toLowerCase() === cat.toLowerCase());
        navigateToCategory(match?.name || cat);
        return;
      }
    }
    if (link.includes('filter=')) {
      const tag = new URLSearchParams(link.split('?')[1] || '').get('filter');
      if (tag) {
        handleFilterNavigate(tag);
        return;
      }
    }
    setCurrentView('products', '/products');
  };

  const isUr = language === 'ur';
  const promoBanner = banners.find((b) => b.placement === 'promo' && b.isEnabled !== false);
  const heroBanners = banners.filter((b) => b.placement === 'hero' && b.isEnabled !== false);

  const slides: HeroSlide[] = useMemo(() => {
    const dbSlides: HeroSlide[] = heroBanners.map((b, idx) => ({
      id: b.id || `hero-${idx}`,
      eyebrow: isUr ? 'پاک تجارت آفیشل اسٹور' : b.subtitle || 'OFFICIAL PAK-TAJARAT STORE',
      title: isUr
        ? 'آپ کی پسند کی ہر چیز، پورے پاکستان میں ڈیلیور'
        : b.title || siteSettings.heroHeadline,
      description: isUr
        ? 'معیاری الیکٹرانکس، فیشن، کچن ویئر اور سکن کیئر کیش آن ڈیلیوری اور 7 دن کی واپسی کے ساتھ حاصل کریں۔'
        : b.description || siteSettings.heroSubheadline,
      image: b.image || '/assets/products/hero-electronics.jpg',
      floatingTag: isUr ? 'کیش آن ڈیلیوری' : b.badge?.split('·')[0]?.trim() || 'Up to 35% Off',
      ctaText: isUr ? 'ابھی خریداری کریں' : b.ctaText || 'Shop Deals',
      action: () => handleBannerLink(b.ctaLink),
      secondaryText: isUr ? 'نئی آمد دیکھیں' : b.secondaryCtaText || 'Explore New',
      secondaryAction: () => handleBannerLink(b.secondaryCtaLink || '/products?filter=new'),
    }));

    const fallbackSlides: HeroSlide[] = [
      {
        id: 'curated-fashion',
        eyebrow: isUr ? 'موسمی فیشن کلیکشن' : 'SEASONAL FASHION EDIT',
        title: isUr
          ? 'کڑھائی والے لان سوٹس اور شالز'
          : 'Embroidered Lawn & Festive Collection',
        description: isUr
          ? 'تازہ ترین موسمی ڈیزائنز اور بہترین کوالٹی کے کپڑے، اب پورے پاکستان میں مفت ڈیلیوری کی سہولت کے ساتھ۔'
          : 'Explore fine combed lawn suits, jacquard shawls, and everyday wardrobe essentials direct from our warehouse.',
        image: '/assets/products/fashion-shawl.jpg',
        floatingTag: isUr ? '30% تک رعایت' : 'Up to 30% Off',
        ctaText: isUr ? 'فیشن دیکھیں' : 'Shop Fashion',
        action: () => navigateToCategory("Women's Fashion"),
        secondaryText: isUr ? 'تمام کیٹیگریز' : 'All Categories',
        secondaryAction: () => navigateToCategory('all'),
      },
      {
        id: 'curated-home',
        eyebrow: isUr ? 'ہوم اینڈ کچن' : 'HOME & KITCHEN ESSENTIALS',
        title: isUr
          ? 'گھر اور کچن کے لیے معیاری ڈنر سیٹس'
          : 'Crafted Ceramicware & Daily Living',
        description: isUr
          ? 'پائیدار سرامک ڈنر سیٹس اور خوبصورت گھریلو مصنوعات براہِ راست پاک تجارت کی تصدیق شدہ قیمتوں پر۔'
          : 'Upgrade your dining table with scratch-resistant ceramic sets and practical home upgrades shipped nationwide.',
        image: '/assets/products/kitchen-ceramic.jpg',
        floatingTag: isUr ? 'مفت ڈیلیوری' : 'Free Shipping Rs. 2,999+',
        ctaText: isUr ? 'کچن ویئر دیکھیں' : 'Shop Home & Kitchen',
        action: () => navigateToCategory('Home & Kitchen'),
        secondaryText: isUr ? 'آج کی ڈیلز' : "Today's Deals",
        secondaryAction: () => handleFilterNavigate('deals'),
      },
    ];

    if (dbSlides.length === 0) {
      return [
        {
          id: 'default-main',
          eyebrow: isUr ? 'پاک تجارت آفیشل اسٹور' : 'OFFICIAL PAK-TAJARAT STORE',
          title: isUr ? 'آپ کی پسند کی ہر چیز، پورے پاکستان میں ڈیلیور' : siteSettings.heroHeadline,
          description: isUr
            ? 'معیاری الیکٹرانکس، فیشن، کچن ویئر اور سکن کیئر کیش آن ڈیلیوری اور 7 دن کی واپسی کے ساتھ حاصل کریں۔'
            : siteSettings.heroSubheadline,
          image: '/assets/products/hero-electronics.jpg',
          floatingTag: isUr ? 'کیش آن ڈیلیوری' : 'Up to 35% Off',
          ctaText: isUr ? 'ابھی خریداری کریں' : 'Shop Now',
          action: () => handleFilterNavigate('deals'),
          secondaryText: isUr ? 'نئی آمد' : 'Explore New',
          secondaryAction: () => handleFilterNavigate('new'),
        },
        ...fallbackSlides,
      ];
    }

    if (dbSlides.length === 1) {
      return [...dbSlides, ...fallbackSlides];
    }
    return dbSlides;
  }, [heroBanners, isUr, siteSettings.heroHeadline, siteSettings.heroSubheadline, categories]);

  const safeSlideIdx = activeSlide % Math.max(slides.length, 1);
  const currentSlide = slides[safeSlideIdx] || slides[0];

  useEffect(() => {
    if (slides.length <= 1 || isPaused) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % slides.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [slides.length, isPaused]);

  const goPrev = () => setActiveSlide((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setActiveSlide((prev) => (prev + 1) % slides.length);

  const sortedSections = [...homepageSections]
    .filter((s) => s.isVisible)
    .sort((a, b) => a.order - b.order);

  const getProductsForSection = (key: string, limit = 8) => {
    let list = products;
    if (key === 'todays_deals') {
      list = products.filter((p) => p.isTodayDeal || (p.originalPrice && p.originalPrice > p.price));
    } else if (key === 'trending') {
      list = products.filter((p) => p.isTrending);
    } else if (key === 'best_sellers') {
      list = products.filter((p) => p.isBestSeller).sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0));
    } else if (key === 'new_arrivals') {
      list = products.filter((p) => p.isNewArrival);
    } else if (key === 'special_offers') {
      list = products.filter((p) => p.isSpecialOffer);
    } else if (key === 'recommended') {
      list = products.filter((p) => p.isFeatured);
    }
    if (list.length === 0) list = products;
    return list.slice(0, limit);
  };

  return (
    <div className="bg-white dark:bg-zinc-950">
      {/* BAZAAR-PK INSPIRED CONTAINERIZED ROUNDED HERO CAROUSEL */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-5">
        <div
          className="group relative flex flex-col md:flex-row items-center justify-between gap-8 md:gap-10 rounded-[24px] border border-emerald-200/70 dark:border-emerald-900/40 bg-gradient-to-br from-[#ecfdf5] via-[#f4fbf7] to-[#e0f2ed] dark:from-zinc-900 dark:via-[#0b1f18] dark:to-zinc-900 shadow-[0_10px_30px_-10px_rgba(15,157,88,0.18)] px-6 py-8 sm:px-10 sm:py-10 lg:px-16 lg:py-12 overflow-hidden"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null || slides.length <= 1) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const delta = endX - touchStartX.current;
            touchStartX.current = null;
            if (Math.abs(delta) > 45) {
              if (delta > 0) goPrev();
              else goNext();
            }
          }}
          aria-roledescription="carousel"
          aria-label="Featured collections"
        >
          {/* Left / Right Circular Navigation Arrows */}
          {slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous slide"
                className="hidden sm:flex items-center justify-center w-11 h-11 rounded-full bg-white/85 dark:bg-zinc-900/85 hover:bg-[#0F9D58] dark:hover:bg-[#0F9D58] text-[#0A174E] dark:text-white hover:text-white border border-white/70 dark:border-zinc-700/70 backdrop-blur-md shadow-[0_4px_12px_rgba(0,0,0,0.08)] absolute left-3 lg:left-4 top-1/2 -translate-y-1/2 z-10 transition-all duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F9D58]"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next slide"
                className="hidden sm:flex items-center justify-center w-11 h-11 rounded-full bg-white/85 dark:bg-zinc-900/85 hover:bg-[#0F9D58] dark:hover:bg-[#0F9D58] text-[#0A174E] dark:text-white hover:text-white border border-white/70 dark:border-zinc-700/70 backdrop-blur-md shadow-[0_4px_12px_rgba(0,0,0,0.08)] absolute right-3 lg:right-4 top-1/2 -translate-y-1/2 z-10 transition-all duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F9D58]"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          {/* Left Content Column */}
          <div key={currentSlide.id} className="flex-1 w-full max-w-[520px] z-[2] space-y-5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-[0.15em] uppercase text-[#0F9D58] dark:text-emerald-400">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{currentSlide.eyebrow}</span>
            </div>

            <h1 className="font-display text-[clamp(2rem,3.6vw,3.15rem)] font-extrabold tracking-[-0.02em] leading-[1.13] text-[#0A174E] dark:text-white [text-wrap:balance]">
              {currentSlide.title}
            </h1>

            <p className="text-sm sm:text-[1.05rem] text-slate-600 dark:text-zinc-300 leading-relaxed max-w-[440px]">
              {currentSlide.description}
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={currentSlide.action}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-[#0F9D58] hover:bg-[#0B7B44] text-white font-display font-semibold text-sm sm:text-[15px] shadow-[0_8px_20px_-4px_rgba(15,157,88,0.45)] hover:shadow-[0_12px_24px_-4px_rgba(15,157,88,0.55)] transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap"
              >
                <span>{currentSlide.ctaText}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {currentSlide.secondaryText && currentSlide.secondaryAction && (
                <button
                  type="button"
                  onClick={currentSlide.secondaryAction}
                  className="text-sm font-semibold text-[#0A174E] dark:text-emerald-300 hover:text-[#0F9D58] dark:hover:text-emerald-200 underline decoration-[#0A174E]/30 dark:decoration-emerald-400/40 underline-offset-4 transition-colors whitespace-nowrap"
                >
                  {currentSlide.secondaryText}
                </button>
              )}
            </div>

            {/* Carousel Pagination Dots */}
            {slides.length > 1 && (
              <div className="flex items-center gap-2 pt-3" role="tablist" aria-label="Slide selector">
                {slides.map((slide, idx) => {
                  const isActive = idx === safeSlideIdx;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={`Go to slide ${idx + 1}`}
                      onClick={() => setActiveSlide(idx)}
                      className={`h-[9px] rounded-full border-0 p-0 transition-all duration-300 ${
                        isActive
                          ? 'w-7 bg-[#0F9D58]'
                          : 'w-[9px] bg-slate-300 dark:bg-zinc-600 hover:bg-emerald-400'
                      }`}
                    />
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Framed Media Column */}
          <div className="w-full md:w-auto md:flex-[0_0_45%] flex justify-center md:justify-end relative z-[1]">
            <div className="relative w-full max-w-full md:max-w-[420px] h-[260px] sm:h-[320px] lg:h-[380px] rounded-[20px] overflow-hidden shadow-[0_16px_36px_-12px_rgba(10,23,78,0.22)] bg-gradient-to-br from-emerald-100 to-teal-100 dark:from-zinc-800 dark:to-emerald-950/60">
              {!brokenImages[currentSlide.id] ? (
                <img
                  key={currentSlide.image}
                  src={currentSlide.image}
                  alt={currentSlide.title}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setBrokenImages((prev) => ({ ...prev, [currentSlide.id]: true }))
                  }
                  className="w-full h-full object-cover object-[center_20%] transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
                  <Sparkles className="w-10 h-10 text-[#0F9D58] mb-2" />
                  <span className="font-display font-bold text-sm text-[#0A174E] dark:text-white">
                    {currentSlide.title}
                  </span>
                </div>
              )}

              {/* Subtle Floating Badge */}
              <div className="absolute top-4 right-4 bg-white/95 dark:bg-zinc-900/90 backdrop-blur-md rounded-full px-3.5 py-1.5 shadow-[0_4px_12px_rgba(0,0,0,0.08)]">
                <span className="text-xs font-bold text-[#0F9D58] dark:text-emerald-400 whitespace-nowrap">
                  {currentSlide.floatingTag}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Clean Compact Search Bar & Trending Links Directly Below Hero */}
        <div className="max-w-3xl mx-auto mt-5 space-y-2.5">
          <div className="relative">
            <form
              onSubmit={handleHeroSearchSubmit}
              className="flex items-center bg-white dark:bg-zinc-900 rounded-full p-1.5 shadow-sm border border-slate-200 dark:border-zinc-800 focus-within:border-[#0F9D58]/60 transition-colors"
            >
              <div className="pl-4 pr-2 text-slate-400">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                value={heroSearch}
                onFocus={() => setShowDropdown(true)}
                onBlur={() => setTimeout(() => setShowDropdown(false), 180)}
                onChange={(e) => {
                  setHeroSearch(e.target.value);
                  setShowDropdown(true);
                }}
                placeholder={
                  isUr
                    ? 'مصنوعات، برانڈز یا کیٹیگریز تلاش کریں...'
                    : 'Search products, brands & categories...'
                }
                className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none py-2 pr-2"
              />
              <button
                type="submit"
                className="px-6 py-2 rounded-full bg-[#0F9D58] hover:bg-[#0B7B44] text-white font-display font-semibold text-sm transition-colors whitespace-nowrap"
              >
                {isUr ? 'تلاش کریں' : 'Search'}
              </button>
            </form>

            {showDropdown && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-2 bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-zinc-800 overflow-hidden z-40">
                {suggestions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onMouseDown={() => navigateToProduct(item.slug || item.id)}
                    className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 dark:hover:bg-zinc-800 text-left transition-colors border-b border-slate-100 dark:border-zinc-800 last:border-0"
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-lg object-cover bg-slate-100 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {item.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-zinc-400">{item.category}</div>
                    </div>
                    <div className="text-sm font-bold text-[#0F9D58] tabular-nums shrink-0">
                      Rs. {Number(item.price).toLocaleString()}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-zinc-400">
            <span className="font-medium text-slate-700 dark:text-zinc-300">Trending:</span>
            {(siteSettings.heroTrendingTags || ['Smartwatches', 'Lawn Suits', 'Wireless Earbuds']).map(
              (tag, idx, arr) => (
                <React.Fragment key={tag}>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery(tag);
                      setActiveCategoryFilter('all');
                      setCurrentView('products', `/products?q=${encodeURIComponent(tag)}`);
                    }}
                    className="hover:text-[#0F9D58] underline decoration-slate-300 dark:decoration-zinc-700 underline-offset-4 transition-colors"
                  >
                    {tag}
                  </button>
                  {idx < arr.length - 1 && <span className="text-slate-300 dark:text-zinc-700">·</span>}
                </React.Fragment>
              )
            )}
          </div>
        </div>
      </section>

      {/* BAZAAR-PK INSPIRED UNIFIED 4-COLUMN TRUST BAR */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-6">
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-[0_4px_15px_rgba(0,0,0,0.03)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 py-6 px-4">
          {[
            {
              icon: Banknote,
              title: isUr ? 'کیش آن ڈیلیوری' : 'Cash on delivery',
              sub: isUr ? 'پارسل وصولی پر ادائیگی' : 'Pay when your parcel arrives',
            },
            {
              icon: Truck,
              title: isUr ? 'تیز ترین ڈیلیوری' : 'Fast delivery',
              sub: isUr ? 'پاکستان بھر میں 2 تا 5 دن' : '2–5 days nationwide shipping',
            },
            {
              icon: RotateCcw,
              title: isUr ? '7 دن آسان واپسی' : '7-day returns',
              sub: isUr ? 'مکمل خریدار تحفظ' : 'Hassle-free buyer protection',
            },
            {
              icon: Factory,
              title: isUr ? 'براہِ راست قیمتیں' : 'Direct store prices',
              sub: isUr ? 'تصدیق شدہ معیار' : 'Verified Pak-Tajarat quality',
            },
          ].map((usp, idx) => (
            <div
              key={usp.title}
              className={`group flex flex-col items-center text-center px-4 py-3 ${
                idx > 0 ? 'border-t sm:border-t-0 lg:border-l border-slate-100 dark:border-zinc-800' : ''
              } ${idx === 2 ? 'sm:border-t lg:border-t-0' : ''} ${idx === 3 ? 'sm:border-t lg:border-t-0' : ''}`}
            >
              <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-[#0F9D58] group-hover:bg-[#0F9D58] group-hover:text-white flex items-center justify-center mb-3 transition-all duration-200 group-hover:-translate-y-0.5">
                <usp.icon className="w-5 h-5" />
              </div>
              <div className="font-display font-bold text-[15px] text-[#0A174E] dark:text-white mb-0.5">
                {usp.title}
              </div>
              <div className="text-xs text-slate-500 dark:text-zinc-400">{usp.sub}</div>
            </div>
          ))}
        </div>
      </section>

      {/* DYNAMIC HOMEPAGE SECTIONS */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-14">
        {sortedSections.map((section) => {
          if (section.key === 'categories') {
            return (
              <section key={section.key}>
                <div className="flex items-end justify-between gap-4 mb-6">
                  <div>
                    <h2 className="font-display text-2xl font-extrabold text-[#0A174E] dark:text-white tracking-tight">
                      {section.title}
                    </h2>
                    {section.subtitle && (
                      <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
                        {section.subtitle}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateToCategory('all')}
                    className="text-sm font-semibold text-[#0F9D58] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <span>See all</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                  {categories.slice(0, section.limit || 10).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => navigateToCategory(cat.name)}
                      className="group bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-3.5 text-left hover:border-[#0F9D58]/50 hover:shadow-md transition-all"
                    >
                      <div className="aspect-[4/3] rounded-xl bg-slate-50 dark:bg-zinc-950 overflow-hidden mb-3">
                        <img
                          src={cat.imageUrl || '/assets/products/hero-electronics.jpg'}
                          alt={cat.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <div className="font-display font-bold text-sm text-slate-900 dark:text-white group-hover:text-[#0F9D58] truncate">
                        {cat.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                        {cat.productCount ?? products.filter((p) => p.category === cat.name).length} items
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            );
          }

          if (section.key === 'customer_reviews') {
            return (
              <section key={section.key} className="bg-slate-50 dark:bg-zinc-900/50 rounded-3xl p-6 sm:p-8 border border-slate-200/70 dark:border-zinc-800">
                <div className="flex items-end justify-between gap-4 mb-6">
                  <div>
                    <h2 className="font-display text-2xl font-extrabold text-[#0A174E] dark:text-white">
                      {section.title}
                    </h2>
                    {section.subtitle && (
                      <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">{section.subtitle}</p>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {reviews.slice(0, section.limit || 4).map((rev) => (
                    <div
                      key={rev.id}
                      className="bg-white dark:bg-zinc-900 rounded-2xl p-5 border border-slate-200/70 dark:border-zinc-800 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-0.5 text-amber-400 mb-3">
                          {Array.from({ length: rev.rating }).map((_, idx) => (
                            <Star key={idx} className="w-4 h-4 fill-current" />
                          ))}
                        </div>
                        <p className="text-xs sm:text-[13px] text-slate-700 dark:text-zinc-300 leading-relaxed">
                          &ldquo;{rev.comment}&rdquo;
                        </p>
                      </div>
                      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-900 dark:text-white">{rev.userName}</span>
                        <span className="text-[#0F9D58] font-medium">Verified Buyer</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          const items = getProductsForSection(section.key, section.limit || 8);
          return (
            <React.Fragment key={section.key}>
              <section>
                <div className="flex items-end justify-between gap-4 mb-6">
                  <div>
                    <h2 className="font-display text-2xl font-extrabold text-[#0A174E] dark:text-white tracking-tight">
                      {section.title}
                    </h2>
                    {section.subtitle && (
                      <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
                        {section.subtitle}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateToCategory('all')}
                    className="text-sm font-semibold text-[#0F9D58] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <span>Explore all</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {items.map((product) => (
                    <ProductCard key={`${section.key}-${product.id}`} product={product} />
                  ))}
                </div>
              </section>

              {/* Show Mid-Page Promotional Banner matching bazaar-pk.com season-sale card */}
              {section.key === 'trending' && promoBanner && (
                <section className="rounded-[24px] overflow-hidden border border-emerald-200/70 dark:border-emerald-900/40 bg-gradient-to-br from-[#ecfdf5] via-[#f4fbf7] to-[#e0f2ed] dark:from-zinc-900 dark:via-[#0b1f18] dark:to-zinc-900 shadow-[0_10px_25px_-8px_rgba(15,157,88,0.14)] px-6 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                  <div className="lg:col-span-7 space-y-4">
                    {promoBanner.badge && (
                      <div className="text-xs font-bold tracking-[0.08em] uppercase text-[#0F9D58] dark:text-emerald-400">
                        {promoBanner.badge}
                      </div>
                    )}
                    <h3 className="font-display text-[clamp(1.85rem,3vw,2.6rem)] font-extrabold text-[#0A174E] dark:text-white leading-[1.15] [text-wrap:balance]">
                      {promoBanner.title}
                    </h3>
                    <p className="text-sm sm:text-base text-slate-600 dark:text-zinc-300 max-w-xl leading-relaxed">
                      {promoBanner.description}
                    </p>
                    <button
                      type="button"
                      onClick={() => navigateToCategory("Women's Fashion")}
                      className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#0F9D58] hover:bg-[#0B7B44] text-white font-display font-semibold text-sm shadow-[0_8px_18px_-4px_rgba(15,157,88,0.4)] hover:shadow-[0_12px_22px_-4px_rgba(15,157,88,0.5)] transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap"
                    >
                      <span>{promoBanner.ctaText || 'Shop Collection'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="lg:col-span-5">
                    <div className="relative h-56 sm:h-64 lg:h-72 rounded-[20px] overflow-hidden shadow-[0_14px_28px_-8px_rgba(10,23,78,0.18)]">
                      <img
                        src={promoBanner.image || '/assets/products/fashion-shawl.jpg'}
                        alt={promoBanner.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-center"
                      />
                    </div>
                  </div>
                </section>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
