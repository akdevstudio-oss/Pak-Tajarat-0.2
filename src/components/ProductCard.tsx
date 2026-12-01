import React from 'react';
import { Eye, Heart, ShoppingBag, Star } from 'lucide-react';
import { Product } from '../shared/types';
import { useStore } from '../context/StoreContext';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const {
    navigateToProduct,
    addToCart,
    wishlistIds,
    toggleWishlist,
    setQuickViewProduct,
  } = useStore();

  const isWishlisted = wishlistIds.includes(product.id);
  const discountPct =
    product.originalPrice && product.originalPrice > product.price
      ? Math.round(((product.originalPrice - product.price) / product.originalPrice) * 100)
      : 0;
  const isOutOfStock = product.stock <= 0;

  return (
    <article className="group bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 overflow-hidden flex flex-col transition-all duration-200 hover:shadow-lg hover:border-slate-300 dark:hover:border-zinc-700">
      {/* Image Container */}
      <div className="relative aspect-[4/3] bg-slate-50 dark:bg-zinc-950 overflow-hidden">
        <button
          type="button"
          onClick={() => navigateToProduct(product)}
          className="block w-full h-full focus:outline-none"
          aria-label={product.name}
        >
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            referrerPolicy="no-referrer"
          />
        </button>

        {/* Single Clean Status Tag (Top Left) */}
        {isOutOfStock ? (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-slate-900/85 text-white text-[11px] font-semibold">
            Out of Stock
          </span>
        ) : discountPct > 0 ? (
          <span className="absolute top-3 left-3 px-2 py-0.5 rounded-md bg-[#0F9D58] text-white text-[11px] font-bold tabular-nums">
            -{discountPct}%
          </span>
        ) : null}

        {/* Top-Right Compact Action Icons */}
        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleWishlist(product.id);
            }}
            className={`w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-sm border transition-colors ${
              isWishlisted
                ? 'bg-rose-500 text-white border-rose-500'
                : 'bg-white/90 dark:bg-zinc-900/90 text-slate-600 dark:text-zinc-300 border-slate-200 dark:border-zinc-700 hover:text-rose-500'
            }`}
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          >
            <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setQuickViewProduct(product);
            }}
            className="w-8 h-8 rounded-full bg-white/90 dark:bg-zinc-900/90 text-slate-600 dark:text-zinc-300 border border-slate-200 dark:border-zinc-700 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:text-[#0F9D58]"
            aria-label="Quick view"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Product Metadata */}
      <div className="p-4 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500 dark:text-zinc-400 mb-1">
          <span className="truncate">{product.category}</span>
          <span className="inline-flex items-center gap-1 text-amber-500 shrink-0 tabular-nums">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            <span className="text-slate-700 dark:text-zinc-300 font-semibold">{product.rating?.toFixed(1) || '4.8'}</span>
            <span className="text-slate-400">({product.reviewsCount || 0})</span>
          </span>
        </div>

        <button
          type="button"
          onClick={() => navigateToProduct(product)}
          className="text-left font-display font-bold text-[14.5px] leading-snug text-slate-900 dark:text-white line-clamp-2 hover:text-[#0F9D58] transition-colors mb-2"
        >
          {product.name}
        </button>

        <div className="mt-auto pt-2 flex items-end justify-between gap-2">
          <div>
            <div className="font-display font-extrabold text-[16px] text-slate-900 dark:text-white tabular-nums">
              Rs. {product.price.toLocaleString()}
            </div>
            {product.originalPrice && product.originalPrice > product.price && (
              <div className="text-xs text-slate-400 line-through tabular-nums">
                Rs. {product.originalPrice.toLocaleString()}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() => addToCart(product, 1, product.variants?.[0])}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 dark:bg-[#0F9D58] hover:bg-[#0F9D58] dark:hover:bg-[#0B7B44] disabled:bg-slate-200 dark:disabled:bg-zinc-800 disabled:text-slate-400 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{isOutOfStock ? 'Sold Out' : 'Add'}</span>
          </button>
        </div>
      </div>
    </article>
  );
};
