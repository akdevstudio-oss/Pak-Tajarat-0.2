import React, { useState, useEffect } from 'react';
import { ArrowRight, Check, ShoppingBag, Star, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const QuickViewModal: React.FC = () => {
  const { quickViewProduct, setQuickViewProduct, addToCart, navigateToProduct } = useStore();
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [qty, setQty] = useState(1);

  useEffect(() => {
    if (quickViewProduct) {
      setSelectedVariantId(quickViewProduct.variants?.[0]?.id || '');
      setQty(1);
    }
  }, [quickViewProduct]);

  if (!quickViewProduct) return null;

  const activeVariant = quickViewProduct.variants?.find((v) => v.id === selectedVariantId);
  const price = activeVariant?.price ?? quickViewProduct.price;
  const stock = activeVariant?.stock ?? quickViewProduct.stock;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
        onClick={() => setQuickViewProduct(null)}
      />
      <div className="relative z-10 w-full max-w-2xl bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-zinc-800 overflow-hidden grid grid-cols-1 md:grid-cols-2">
        <button
          type="button"
          onClick={() => setQuickViewProduct(null)}
          className="absolute top-3 right-3 z-20 p-2 rounded-full bg-white/90 dark:bg-zinc-800 text-slate-600 dark:text-zinc-200 hover:bg-slate-100"
          aria-label="Close quick view"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="bg-slate-50 dark:bg-zinc-950 flex items-center justify-center p-4">
          <img
            src={quickViewProduct.image}
            alt={quickViewProduct.name}
            className="w-full aspect-square object-cover rounded-xl"
          />
        </div>

        <div className="p-6 flex flex-col justify-between space-y-4">
          <div>
            <div className="text-xs font-semibold text-[#0F9D58] mb-1">
              {quickViewProduct.category} {quickViewProduct.brand ? `· ${quickViewProduct.brand}` : ''}
            </div>
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white leading-snug">
              {quickViewProduct.name}
            </h3>
            <div className="flex items-center gap-2 mt-2 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1 font-semibold text-amber-500">
                <Star className="w-3.5 h-3.5 fill-amber-400" />
                {quickViewProduct.rating?.toFixed(1) || '4.8'}
              </span>
              <span>({quickViewProduct.reviewsCount || 0} reviews)</span>
              <span>·</span>
              <span className={stock > 0 ? 'text-[#0F9D58] font-medium' : 'text-rose-500 font-medium'}>
                {stock > 0 ? `${stock} in stock` : 'Out of stock'}
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-2.5">
              <span className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                Rs. {price.toLocaleString()}
              </span>
              {quickViewProduct.originalPrice && quickViewProduct.originalPrice > price && (
                <span className="text-sm text-slate-400 line-through tabular-nums">
                  Rs. {quickViewProduct.originalPrice.toLocaleString()}
                </span>
              )}
            </div>

            <p className="text-xs text-slate-600 dark:text-zinc-400 mt-3 line-clamp-3 leading-relaxed">
              {quickViewProduct.shortDescription || quickViewProduct.description}
            </p>

            {quickViewProduct.variants && quickViewProduct.variants.length > 0 && (
              <div className="mt-4">
                <div className="text-xs font-semibold text-slate-700 dark:text-zinc-300 mb-1.5">
                  Select Option
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {quickViewProduct.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors inline-flex items-center gap-1 ${
                        selectedVariantId === v.id
                          ? 'border-[#0F9D58] bg-emerald-50 dark:bg-emerald-950/40 text-[#0F9D58]'
                          : 'border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300'
                      }`}
                    >
                      {selectedVariantId === v.id && <Check className="w-3 h-3" />}
                      <span>{v.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2.5 pt-2">
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                max={Math.max(1, stock)}
                value={qty}
                onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                className="w-16 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-center text-sm font-semibold tabular-nums"
              />
              <button
                type="button"
                disabled={stock <= 0}
                onClick={() => {
                  addToCart(quickViewProduct, qty, activeVariant);
                  setQuickViewProduct(null);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#0F9D58] hover:bg-[#0B7B44] disabled:bg-slate-300 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Add to Cart</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                const target = quickViewProduct;
                setQuickViewProduct(null);
                navigateToProduct(target);
              }}
              className="w-full py-2 text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:text-[#0F9D58] inline-flex items-center justify-center gap-1"
            >
              <span>View Full Product Details</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
