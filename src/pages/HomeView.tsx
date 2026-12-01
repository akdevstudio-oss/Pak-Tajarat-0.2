import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Banknote,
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

  const promoBanner = banners.find((b) => b.placement === 'promo' && b.isEnabled !== false);
  const heroBanners = banners.filter((b) => b.placement === 'hero' && b.isEnabled !== false);
  const primaryHero = heroBanners[0];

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

  const isUr = language === 'ur';

  return (
    <div className="bg-white dark:bg-zinc-950">
      {/* FULL-WIDTH MARKAZ-INSPIRED GEOMETRIC HERO */}
      <section className="hero-mesh-bg relative overflow-hidden text-white pt-10 pb-20 sm:pt-14 sm:pb-24">
        {/* Subtle Geometric Circle-Grid Pattern */}
        <svg
          className="absolute inset-0 w-full h-full opacity-[0.09] pointer-events-none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <pattern id="pt-geo-grid" width="44" height="44" patternUnits="userSpaceOnUse">
              <circle cx="22" cy="22" r="14" fill="none" stroke="white" strokeWidth="1" />
              <path d="M0 22H44M22 0V44" stroke="white" strokeWidth="0.4" strokeOpacity="0.4" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#pt-geo-grid)" />
        </svg>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Hero Column */}
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 backdrop-blur-xs text-xs font-medium text-emerald-100">
              <Sparkles className="w-3.5 h-3.5 text-[#7ED321]" />
              <span>{primaryHero?.badge || siteSettings.heroBadgeText}</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-[48px] font-extrabold tracking-tight leading-[1.1] text-white">
              {isUr
                ? 'آپ کی پسند کی ہر چیز، پورے پاکستان میں ڈیلیور'
                : primaryHero?.title || siteSettings.heroHeadline}
            </h1>

            <p className="text-sm sm:text-base text-slate-200 max-w-xl leading-relaxed">
              {isUr
                ? 'پاک تجارت کے اپنے اسٹور سے معیاری الیکٹرانکس، فیشن، کچن ویئر اور سکن کیئر کیش آن ڈیلیوری کے ساتھ حاصل کریں۔'
                : primaryHero?.description || siteSettings.heroSubheadline}
            </p>

            {/* Instant Search Bar with Live Dropdown */}
            <div className="relative max-w-xl pt-1">
              <form
                onSubmit={handleHeroSearchSubmit}
                className="flex items-center bg-white rounded-2xl p-1.5 shadow-xl border border-white/20"
              >
                <div className="pl-3.5 pr-2 text-slate-400">
                  <Search className="w-5 h-5" />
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
                      : 'Find products, brands & categories'
                  }
                  className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none py-2.5 pr-2"
                />
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#0F9D58] hover:bg-[#0B7B44] text-white font-display font-bold text-sm transition-colors whitespace-nowrap"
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

            {/* Trending Quick Links */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-200">
              <span className="text-slate-300 font-medium">Trending:</span>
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
                      className="underline decoration-white/40 underline-offset-4 hover:text-[#7ED321] transition-colors"
                    >
                      {tag}
                    </button>
                    {idx < arr.length - 1 && <span className="text-white/30">·</span>}
                  </React.Fragment>
                )
              )}
            </div>

            <p className="text-xs text-emerald-100/80 pt-1">
              Official {siteSettings.storeName} direct store — inspected inventory, transparent PKR pricing, pay on arrival.
            </p>
          </div>

          {/* Right Hero Column: 2 Stacked Translucent Collection Spotlight Cards */}
          <div className="lg:col-span-5 space-y-4">
            <button
              type="button"
              onClick={() => handleFilterNavigate('deals')}
              className="w-full text-left rounded-2xl bg-white/[0.08] hover:bg-white/[0.13] border border-white/15 backdrop-blur-md p-5 sm:p-6 transition-all group"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-emerald-200 mb-1.5">
                <span className="inline-flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-emerald-400/20 text-[#7ED321] text-[10px] font-bold">PK</span>
                  <span>Pak-Tajarat Official Deals</span>
                </span>
                <ArrowRight className="w-4 h-4 text-white/70 group-hover:translate-x-1 transition-transform" />
              </div>
              <h2 className="font-display text-xl font-bold text-white">
                Today&apos;s Top Deals
              </h2>
              <p className="text-xs text-slate-200 mt-1 leading-relaxed">
                Direct store markdowns on electronics, fashion & kitchenware — delivered fast with Cash on Delivery.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-medium text-emerald-50">
                <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/10">Up to 35% off</span>
                <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/10">Cash on delivery</span>
                <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/10">7-day returns</span>
              </div>
              <div className="mt-4 text-xs font-bold text-white inline-flex items-center gap-1 group-hover:text-[#7ED321]">
                <span>Shop Top Deals</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleFilterNavigate('new')}
              className="w-full text-left rounded-2xl bg-white/[0.08] hover:bg-white/[0.13] border border-white/15 backdrop-blur-md p-5 sm:p-6 transition-all group"
            >
              <div className="flex items-center justify-between text-xs font-semibold text-emerald-200 mb-1.5">
                <span className="inline-flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-white/15 text-white text-[10px] font-bold">NEW</span>
                  <span>Fresh Warehouse Stock</span>
                </span>
                <ArrowRight className="w-4 h-4 text-white/70 group-hover:translate-x-1 transition-transform" />
              </div>
              <h2 className="font-display text-xl font-bold text-white">
                Explore New Arrivals
              </h2>
              <p className="text-xs text-slate-200 mt-1 leading-relaxed">
                Latest AMOLED wearables, seasonal embroidered lawn, ceramic dining sets & botanical skincare.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-medium text-emerald-50">
                <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/10">Inspected quality</span>
                <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/10">Free shipping Rs. 2,999+</span>
                <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/10">2–5 days delivery</span>
              </div>
              <div className="mt-4 text-xs font-bold text-white inline-flex items-center gap-1 group-hover:text-[#7ED321]">
                <span>Explore New Arrivals</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* FLOATING 4-COLUMN TRUST STRIP MATCHING REFERENCE */}
      <section className="relative z-20 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 -mt-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            {
              icon: Banknote,
              title: isUr ? 'کیش آن ڈیلیوری' : 'Cash on delivery',
              sub: isUr ? 'پارسل وصولی پر ادائیگی' : 'Pay when it arrives',
            },
            {
              icon: Truck,
              title: isUr ? 'تیز ترین ڈیلیوری' : 'Fast delivery',
              sub: isUr ? 'پاکستان بھر میں 2 تا 5 دن' : '2–5 days nationwide',
            },
            {
              icon: RotateCcw,
              title: isUr ? '7 دن آسان واپسی' : '7-day returns',
              sub: isUr ? 'مکمل خریدار تحفظ' : 'Buyer protection',
            },
            {
              icon: Factory,
              title: isUr ? 'براہِ راست قیمتیں' : 'Direct store prices',
              sub: isUr ? 'تصدیق شدہ معیار' : 'Verified Pak-Tajarat quality',
            },
          ].map((usp) => (
            <div
              key={usp.title}
              className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 px-5 py-4 shadow-md flex items-center gap-3.5"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-[#0F9D58] flex items-center justify-center shrink-0">
                <usp.icon className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display font-bold text-sm text-slate-900 dark:text-white">
                  {usp.title}
                </div>
                <div className="text-xs text-slate-500 dark:text-zinc-400">{usp.sub}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* DYNAMIC HOMEPAGE SECTIONS */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-14">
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

              {/* Show Mid-Page Promotional Banner cleanly right after Trending */}
              {section.key === 'trending' && promoBanner && (
                <section className="rounded-3xl overflow-hidden bg-gradient-to-r from-[#0A174E] to-[#0F9D58] text-white grid grid-cols-1 lg:grid-cols-12 items-center">
                  <div className="lg:col-span-7 p-8 sm:p-10 space-y-4">
                    {promoBanner.badge && (
                      <span className="inline-block px-3 py-1 rounded-full bg-white/15 text-xs font-semibold text-emerald-100">
                        {promoBanner.badge}
                      </span>
                    )}
                    <h3 className="font-display text-2xl sm:text-3xl font-extrabold leading-tight">
                      {promoBanner.title}
                    </h3>
                    <p className="text-sm text-emerald-50/90 max-w-xl">
                      {promoBanner.description}
                    </p>
                    <button
                      type="button"
                      onClick={() => navigateToCategory("Women's Fashion")}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-slate-950 font-display font-bold text-sm hover:bg-emerald-50 transition-colors"
                    >
                      <span>{promoBanner.ctaText || 'Shop Collection'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="lg:col-span-5 h-56 lg:h-72">
                    <img
                      src={promoBanner.image || '/assets/products/fashion-shawl.jpg'}
                      alt={promoBanner.title}
                      className="w-full h-full object-cover"
                    />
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
