import React, { useMemo, useState } from 'react';
import { Filter, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';

export const ProductsView: React.FC = () => {
  const {
    products,
    categories,
    brands,
    activeCategoryFilter,
    setActiveCategoryFilter,
    activeSubcategoryFilter,
    setActiveSubcategoryFilter,
    activeProductFilterTag,
    setActiveProductFilterTag,
    searchQuery,
    setSearchQuery,
  } = useStore();

  const [selectedBrand, setSelectedBrand] = useState<string>('all');
  const [maxPrice, setMaxPrice] = useState<number>(20000);
  const [onlyInStock, setOnlyInStock] = useState<boolean>(false);
  const [onlyDiscounted, setOnlyDiscounted] = useState<boolean>(false);
  const [minRating, setMinRating] = useState<number>(0);
  const [sortBy, setSortBy] = useState<string>('featured');
  const [page, setPage] = useState<number>(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);

  const pageSize = 12;

  const activeCategoryObj = useMemo(() => {
    if (!activeCategoryFilter || activeCategoryFilter === 'all') return null;
    return (
      categories.find(
        (c) =>
          c.name.toLowerCase() === activeCategoryFilter.toLowerCase() ||
          c.slug.toLowerCase() === activeCategoryFilter.toLowerCase()
      ) || null
    );
  }, [categories, activeCategoryFilter]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (q) {
        const hay = `${p.name} ${p.category} ${p.subcategory || ''} ${p.brand || ''} ${(p.tags || []).join(' ')} ${p.shortDescription || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (activeCategoryFilter && activeCategoryFilter !== 'all') {
        const catSlug = p.category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        if (
          p.category.toLowerCase() !== activeCategoryFilter.toLowerCase() &&
          catSlug !== activeCategoryFilter.toLowerCase()
        ) {
          return false;
        }
      }
      if (activeSubcategoryFilter) {
        const subSlug = (p.subcategory || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        if (
          (p.subcategory || '').toLowerCase() !== activeSubcategoryFilter.toLowerCase() &&
          subSlug !== activeSubcategoryFilter.toLowerCase()
        ) {
          return false;
        }
      }
      if (activeProductFilterTag === 'deals' && !p.isTodayDeal && !(p.originalPrice && p.originalPrice > p.price)) {
        return false;
      }
      if (activeProductFilterTag === 'new' && !p.isNewArrival) return false;
      if (activeProductFilterTag === 'trending' && !p.isTrending) return false;
      if (activeProductFilterTag === 'bestsellers' && !p.isBestSeller) return false;
      if (selectedBrand !== 'all' && (p.brand || '').toLowerCase() !== selectedBrand.toLowerCase()) return false;
      if (p.price > maxPrice) return false;
      if (onlyInStock && p.stock <= 0) return false;
      if (onlyDiscounted && !(p.originalPrice && p.originalPrice > p.price)) return false;
      if (minRating > 0 && (p.rating || 0) < minRating) return false;
      return true;
    });

    const sorted = [...list];
    if (sortBy === 'price-asc') sorted.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price-desc') sorted.sort((a, b) => b.price - a.price);
    else if (sortBy === 'popular') sorted.sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0));
    else if (sortBy === 'rating') sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    else if (sortBy === 'newest') sorted.sort((a, b) => Number(b.isNewArrival ? 1 : 0) - Number(a.isNewArrival ? 1 : 0));

    return sorted;
  }, [
    products,
    searchQuery,
    activeCategoryFilter,
    activeSubcategoryFilter,
    activeProductFilterTag,
    selectedBrand,
    maxPrice,
    onlyInStock,
    onlyDiscounted,
    minRating,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visibleProducts = filteredProducts.slice((safePage - 1) * pageSize, safePage * pageSize);

  const resetFilters = () => {
    setActiveCategoryFilter('all');
    setActiveSubcategoryFilter('');
    setActiveProductFilterTag('');
    setSearchQuery('');
    setSelectedBrand('all');
    setMaxPrice(20000);
    setOnlyInStock(false);
    setOnlyDiscounted(false);
    setMinRating(0);
    setPage(1);
  };

  const FiltersPanel = (
    <div className="space-y-6">
      {/* Categories */}
      <div>
        <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
          Categories
        </h3>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => {
              setActiveCategoryFilter('all');
              setActiveSubcategoryFilter('');
              setPage(1);
            }}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
              activeCategoryFilter === 'all'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-[#0F9D58] font-semibold'
                : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900'
            }`}
          >
            <span>All Categories</span>
            <span className="text-xs text-slate-400 tabular-nums">{products.length}</span>
          </button>
          {categories.map((cat) => {
            const isSelected =
              activeCategoryFilter.toLowerCase() === cat.name.toLowerCase() ||
              activeCategoryFilter.toLowerCase() === cat.slug.toLowerCase();
            return (
              <div key={cat.id}>
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategoryFilter(cat.name);
                    setActiveSubcategoryFilter('');
                    setPage(1);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                    isSelected
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-[#0F9D58] font-semibold'
                      : 'text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900'
                  }`}
                >
                  <span className="truncate">{cat.name}</span>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {cat.productCount ?? products.filter((p) => p.category === cat.name).length}
                  </span>
                </button>
                {isSelected && cat.subcategories && cat.subcategories.length > 0 && (
                  <div className="pl-4 mt-1 space-y-1">
                    {cat.subcategories.map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => {
                          setActiveSubcategoryFilter(
                            activeSubcategoryFilter === sub.name ? '' : sub.name
                          );
                          setPage(1);
                        }}
                        className={`w-full text-left px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                          activeSubcategoryFilter.toLowerCase() === sub.name.toLowerCase()
                            ? 'text-[#0F9D58] font-bold bg-emerald-50/50 dark:bg-emerald-950/20'
                            : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {sub.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Price Filter */}
      <div className="pt-5 border-t border-slate-100 dark:border-zinc-800">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-400">
            Max Price
          </h3>
          <span className="text-xs font-bold text-[#0F9D58] tabular-nums">
            Rs. {maxPrice.toLocaleString()}
          </span>
        </div>
        <input
          type="range"
          min={1000}
          max={20000}
          step={500}
          value={maxPrice}
          onChange={(e) => {
            setMaxPrice(Number(e.target.value));
            setPage(1);
          }}
          className="w-full accent-[#0F9D58]"
        />
      </div>

      {/* Brands */}
      <div className="pt-5 border-t border-slate-100 dark:border-zinc-800">
        <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
          Brand
        </h3>
        <select
          value={selectedBrand}
          onChange={(e) => {
            setSelectedBrand(e.target.value);
            setPage(1);
          }}
          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
        >
          <option value="all">All Brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.name}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      {/* Quick Toggles */}
      <div className="pt-5 border-t border-slate-100 dark:border-zinc-800 space-y-2.5">
        <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={onlyInStock}
            onChange={(e) => setOnlyInStock(e.target.checked)}
            className="rounded accent-[#0F9D58]"
          />
          <span>In Stock Only</span>
        </label>
        <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={onlyDiscounted}
            onChange={(e) => setOnlyDiscounted(e.target.checked)}
            className="rounded accent-[#0F9D58]"
          />
          <span>On Sale / Discounted</span>
        </label>
      </div>

      {/* Minimum Rating */}
      <div className="pt-5 border-t border-slate-100 dark:border-zinc-800">
        <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
          Minimum Rating
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {[0, 4, 4.5].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setMinRating(r)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1 ${
                minRating === r
                  ? 'border-[#0F9D58] bg-emerald-50 dark:bg-emerald-950/40 text-[#0F9D58]'
                  : 'border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300'
              }`}
            >
              {r === 0 ? 'All' : (
                <>
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                  <span>{r}+</span>
                </>
              )}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={resetFilters}
        className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900"
      >
        Reset All Filters
      </button>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Category Header */}
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-100 dark:border-zinc-800 pb-6">
        <div>
          <div className="text-xs font-semibold text-[#0F9D58] uppercase tracking-wider mb-1">
            Pak-Tajarat Storefront
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0A174E] dark:text-white">
            {activeCategoryObj?.name ||
              (activeProductFilterTag === 'deals'
                ? "Today's Top Deals"
                : activeProductFilterTag === 'new'
                ? 'New Arrivals'
                : 'All Products')}
            {activeSubcategoryFilter ? ` — ${activeSubcategoryFilter}` : ''}
          </h1>
          {activeCategoryObj?.description && (
            <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1 max-w-2xl">
              {activeCategoryObj.description}
            </p>
          )}
        </div>

        {/* Search & Sort Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search in catalogue..."
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm w-48 sm:w-56 focus:outline-none focus:border-[#0F9D58]"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm font-medium"
          >
            <option value="featured">Featured</option>
            <option value="popular">Most Popular</option>
            <option value="newest">Newest Arrivals</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
          </select>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-sm font-semibold"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-24 bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-5">
            <div className="flex items-center gap-2 font-display font-bold text-slate-900 dark:text-white mb-4">
              <Filter className="w-4 h-4 text-[#0F9D58]" />
              <span>Filters</span>
            </div>
            {FiltersPanel}
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400 mb-4">
            <span className="tabular-nums">
              Showing <strong>{visibleProducts.length}</strong> of <strong>{filteredProducts.length}</strong> products
            </span>
            {(activeCategoryFilter !== 'all' || searchQuery || activeProductFilterTag) && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-[#0F9D58] font-semibold hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>

          {visibleProducts.length === 0 ? (
            <div className="bg-slate-50 dark:bg-zinc-900/50 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-12 text-center">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                No matching products found
              </h3>
              <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1 mb-5">
                Try clearing filters or searching for another item.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-5 py-2.5 rounded-xl bg-[#0F9D58] text-white text-sm font-semibold"
              >
                Show All Products
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {visibleProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-2">
              {Array.from({ length: totalPages }).map((_, idx) => {
                const pNum = idx + 1;
                return (
                  <button
                    key={pNum}
                    type="button"
                    onClick={() => {
                      setPage(pNum);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`w-9 h-9 rounded-xl text-sm font-bold tabular-nums transition-colors ${
                      safePage === pNum
                        ? 'bg-[#0F9D58] text-white'
                        : 'bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:border-[#0F9D58]'
                    }`}
                  >
                    {pNum}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filters Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileFiltersOpen(false)} />
          <div className="relative z-10 w-80 max-w-[85vw] bg-white dark:bg-zinc-950 h-full overflow-y-auto p-5">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100 dark:border-zinc-800">
              <span className="font-display font-bold text-base">Filter Catalogue</span>
              <button type="button" onClick={() => setMobileFiltersOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            {FiltersPanel}
          </div>
        </div>
      )}
    </div>
  );
};
