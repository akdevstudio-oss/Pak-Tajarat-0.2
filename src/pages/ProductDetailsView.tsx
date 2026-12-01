import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Heart,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  ZoomIn,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';

export const ProductDetailsView: React.FC = () => {
  const {
    selectedProduct,
    products,
    reviews,
    recentlyViewedIds,
    addToCart,
    wishlistIds,
    toggleWishlist,
    setZoomImageUrl,
    setCurrentView,
    navigateToCategory,
    addReview,
    currentUser,
  } = useStore();

  const product = selectedProduct || products[0];
  const [activeImage, setActiveImage] = useState<string>(product?.image || '');
  const [selectedVariantId, setSelectedVariantId] = useState<string>(product?.variants?.[0]?.id || '');
  const [qty, setQty] = useState<number>(1);
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState<string>('');
  const [reviewerName, setReviewerName] = useState<string>('');
  const [submittingReview, setSubmittingReview] = useState<boolean>(false);

  useEffect(() => {
    if (product) {
      setActiveImage(product.images?.[0] || product.image);
      setSelectedVariantId(product.variants?.[0]?.id || '');
      setQty(1);
    }
  }, [product?.id]);

  // Product JSON-LD structured data
  const jsonLd = useMemo(() => {
    if (!product) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      image: product.images?.length ? product.images : [product.image],
      description: product.shortDescription || product.description,
      sku: product.sku,
      brand: { '@type': 'Brand', name: product.brand || 'Pak-Tajarat' },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'PKR',
        price: product.price,
        availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      },
    };
  }, [product]);

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto py-16 px-4 text-center">
        <p className="text-slate-500">Product not found.</p>
      </div>
    );
  }

  const gallery = product.images?.length ? product.images : [product.image];
  const activeVariant = product.variants?.find((v) => v.id === selectedVariantId);
  const displayPrice = activeVariant?.price ?? product.price;
  const displayStock = activeVariant?.stock ?? product.stock;
  const discountPct =
    product.originalPrice && product.originalPrice > displayPrice
      ? Math.round(((product.originalPrice - displayPrice) / product.originalPrice) * 100)
      : 0;
  const isWishlisted = wishlistIds.includes(product.id);

  const productReviews = reviews.filter((r) => r.productId === product.id);
  const relatedProducts = products
    .filter((p) => p.category === product.category && p.id !== product.id)
    .slice(0, 4);
  const recentlyViewed = recentlyViewedIds
    .filter((id) => id !== product.id)
    .map((id) => products.find((p) => p.id === id))
    .filter(Boolean)
    .slice(0, 4);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;
    setSubmittingReview(true);
    try {
      await addReview(product.id, rating, comment.trim(), reviewerName.trim() || undefined);
      setComment('');
      setReviewerName('');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 md:pb-12">
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}

      {/* Breadcrumbs */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-zinc-400 mb-6">
        <button
          type="button"
          onClick={() => setCurrentView('products', '/products')}
          className="inline-flex items-center gap-1 hover:text-[#0F9D58] font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Products</span>
        </button>
        <span>/</span>
        <button
          type="button"
          onClick={() => navigateToCategory(product.category)}
          className="hover:text-[#0F9D58]"
        >
          {product.category}
        </button>
        <span>/</span>
        <span className="text-slate-800 dark:text-zinc-200 font-medium truncate max-w-xs">
          {product.name}
        </span>
      </div>

      {/* Main Split PDP Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Sticky Gallery */}
        <div className="lg:col-span-6 space-y-3 lg:sticky lg:top-24 self-start">
          <div className="relative aspect-[4/3] bg-slate-50 dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 overflow-hidden group">
            <img
              src={activeImage || product.image}
              alt={product.name}
              onClick={() => setZoomImageUrl(activeImage || product.image)}
              className="w-full h-full object-cover cursor-zoom-in"
            />
            <button
              type="button"
              onClick={() => setZoomImageUrl(activeImage || product.image)}
              className="absolute bottom-3 right-3 px-3 py-1.5 rounded-xl bg-white/90 dark:bg-zinc-900/90 text-xs font-semibold text-slate-700 dark:text-zinc-200 inline-flex items-center gap-1.5 shadow-sm"
            >
              <ZoomIn className="w-3.5 h-3.5" />
              <span>Zoom</span>
            </button>
          </div>

          {gallery.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {gallery.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setActiveImage(imgUrl)}
                  className={`w-20 h-20 rounded-xl overflow-hidden border-2 transition-colors shrink-0 ${
                    activeImage === imgUrl
                      ? 'border-[#0F9D58]'
                      : 'border-slate-200 dark:border-zinc-800 hover:border-slate-300'
                  }`}
                >
                  <img src={imgUrl} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Purchase Details */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold mb-2">
              <span className="text-[#0F9D58]">{product.brand || 'Pak-Tajarat'}</span>
              <span className="text-slate-300">·</span>
              <span className="text-slate-500 font-mono">SKU: {activeVariant?.sku || product.sku}</span>
              <span className="text-slate-300">·</span>
              <span className={displayStock > 0 ? 'text-[#0F9D58]' : 'text-rose-500'}>
                {displayStock > 0 ? `In Stock (${displayStock} units)` : 'Out of Stock'}
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white leading-tight">
              {product.name}
            </h1>

            <div className="flex items-center gap-3 mt-3 text-sm">
              <span className="inline-flex items-center gap-1 font-bold text-amber-500">
                <Star className="w-4 h-4 fill-amber-400" />
                <span className="text-slate-900 dark:text-white tabular-nums">
                  {product.rating?.toFixed(1) || '4.8'}
                </span>
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-500 dark:text-zinc-400 tabular-nums">
                {product.reviewsCount || productReviews.length} Verified Reviews
              </span>
            </div>
          </div>

          {/* Pricing Block */}
          <div className="flex flex-wrap items-baseline gap-3 pb-5 border-b border-slate-100 dark:border-zinc-800">
            <span className="font-display text-3xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              Rs. {displayPrice.toLocaleString()}
            </span>
            {product.originalPrice && product.originalPrice > displayPrice && (
              <>
                <span className="text-lg text-slate-400 line-through tabular-nums">
                  Rs. {product.originalPrice.toLocaleString()}
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-[#0F9D58] text-xs font-bold tabular-nums">
                  Save {discountPct}%
                </span>
              </>
            )}
          </div>

          <p className="text-sm text-slate-600 dark:text-zinc-300 leading-relaxed">
            {product.description}
          </p>

          {/* Variants Selector */}
          {product.variants && product.variants.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Choose Variant
              </div>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                      selectedVariantId === v.id
                        ? 'border-[#0F9D58] bg-emerald-50/70 dark:bg-emerald-950/40 text-[#0F9D58] shadow-xs'
                        : 'border-slate-200 dark:border-zinc-700 text-slate-700 dark:text-zinc-300 hover:border-slate-300'
                    }`}
                  >
                    {selectedVariantId === v.id && <Check className="w-3.5 h-3.5" />}
                    <span>{v.name}</span>
                    {v.price && v.price !== product.price && (
                      <span className="text-[11px] opacity-75 tabular-nums">
                        (Rs. {v.price.toLocaleString()})
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity + Purchase Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="inline-flex items-center border border-slate-200 dark:border-zinc-700 rounded-xl bg-white dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="p-3 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 rounded-l-xl"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-4 text-sm font-bold tabular-nums">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(Math.max(1, displayStock), q + 1))}
                className="p-3 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800 rounded-r-xl"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={displayStock <= 0}
              onClick={() => addToCart(product, qty, activeVariant)}
              className="flex-1 min-w-[150px] py-3.5 px-5 rounded-xl bg-[#0F9D58] hover:bg-[#0B7B44] disabled:bg-slate-300 text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{displayStock <= 0 ? 'Out of Stock' : 'Add to Cart'}</span>
            </button>

            <button
              type="button"
              disabled={displayStock <= 0}
              onClick={() => {
                addToCart(product, qty, activeVariant);
                setCurrentView('checkout', '/checkout');
              }}
              className="py-3.5 px-5 rounded-xl bg-[#0A174E] hover:bg-[#0d1f66] disabled:bg-slate-300 text-white font-display font-bold text-sm transition-colors"
            >
              Buy Now
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              className={`p-3.5 rounded-xl border transition-colors ${
                isWishlisted
                  ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/30 text-rose-500'
                  : 'border-slate-200 dark:border-zinc-700 text-slate-600 dark:text-zinc-300 hover:border-rose-400'
              }`}
              aria-label="Save to wishlist"
            >
              <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-current' : ''}`} />
            </button>
          </div>

          {/* Delivery & Returns Assurance Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/70 dark:border-zinc-800 flex items-start gap-2.5">
              <Truck className="w-4 h-4 text-[#0F9D58] shrink-0 mt-0.5" />
              <div className="text-xs">
                <div className="font-bold text-slate-900 dark:text-white">2–5 Days Delivery</div>
                <div className="text-slate-500 dark:text-zinc-400">Cash on Delivery nationwide</div>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/70 dark:border-zinc-800 flex items-start gap-2.5">
              <RotateCcw className="w-4 h-4 text-[#0F9D58] shrink-0 mt-0.5" />
              <div className="text-xs">
                <div className="font-bold text-slate-900 dark:text-white">7-Day Returns</div>
                <div className="text-slate-500 dark:text-zinc-400">Easy replacement guarantee</div>
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-zinc-900 border border-slate-200/70 dark:border-zinc-800 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#0F9D58] shrink-0 mt-0.5" />
              <div className="text-xs">
                <div className="font-bold text-slate-900 dark:text-white">QC Verified</div>
                <div className="text-slate-500 dark:text-zinc-400">Direct Pak-Tajarat stock</div>
              </div>
            </div>
          </div>

          {/* Specifications Table */}
          {product.specifications && Object.keys(product.specifications).length > 0 && (
            <div className="pt-4">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white mb-3">
                Specifications
              </h3>
              <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 overflow-hidden">
                {Object.entries(product.specifications).map(([key, val], idx) => (
                  <div
                    key={key}
                    className={`grid grid-cols-3 px-4 py-2.5 text-xs ${
                      idx % 2 === 0 ? 'bg-slate-50/70 dark:bg-zinc-900/60' : 'bg-white dark:bg-zinc-950'
                    }`}
                  >
                    <div className="font-semibold text-slate-500 dark:text-zinc-400">{key}</div>
                    <div className="col-span-2 text-slate-800 dark:text-zinc-200 font-medium">{String(val)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Customer Reviews Section */}
      <section className="mt-16 pt-10 border-t border-slate-100 dark:border-zinc-800 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mb-2">
            Write a Customer Review
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mb-4">
            Share your hands-on experience with other shoppers across Pakistan.
          </p>
          <form onSubmit={handleReviewSubmit} className="space-y-3 bg-slate-50 dark:bg-zinc-900/60 p-5 rounded-2xl border border-slate-200/70 dark:border-zinc-800">
            {!currentUser && (
              <input
                type="text"
                required
                value={reviewerName}
                onChange={(e) => setReviewerName(e.target.value)}
                placeholder="Your full name"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
              />
            )}
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-zinc-300">Rating:</span>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-0.5 text-amber-400"
                >
                  <Star className={`w-5 h-5 ${star <= rating ? 'fill-amber-400' : 'text-slate-300'}`} />
                </button>
              ))}
            </div>
            <textarea
              required
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="How was the product quality, packaging, and delivery?"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
            />
            <button
              type="submit"
              disabled={submittingReview}
              className="px-5 py-2.5 rounded-xl bg-[#0F9D58] hover:bg-[#0B7B44] text-white text-sm font-semibold transition-colors"
            >
              {submittingReview ? 'Submitting...' : 'Submit Review'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Customer Reviews ({productReviews.length})
          </h2>
          {productReviews.length === 0 ? (
            <p className="text-sm text-slate-500">No reviews yet. Be the first to review this item!</p>
          ) : (
            productReviews.map((rev) => (
              <div
                key={rev.id}
                className="p-4 rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-sm text-slate-900 dark:text-white">{rev.userName}</div>
                  <div className="text-xs text-slate-400">{rev.date}</div>
                </div>
                <div className="flex items-center gap-0.5 text-amber-400">
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Star key={idx} className="w-3.5 h-3.5 fill-current" />
                  ))}
                </div>
                <p className="text-sm text-slate-600 dark:text-zinc-300">{rev.comment}</p>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="mt-14">
          <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white mb-5">
            Related Products
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed */}
      {recentlyViewed.length > 0 && (
        <section className="mt-14">
          <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white mb-5">
            Recently Viewed
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {recentlyViewed.map((p: any) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Sticky Mobile Purchase Bar */}
      <div className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-white dark:bg-zinc-950 border-t border-slate-200 dark:border-zinc-800 px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <div className="text-[11px] text-slate-500">Total Price</div>
          <div className="font-display font-extrabold text-base text-slate-900 dark:text-white tabular-nums">
            Rs. {(displayPrice * qty).toLocaleString()}
          </div>
        </div>
        <button
          type="button"
          disabled={displayStock <= 0}
          onClick={() => addToCart(product, qty, activeVariant)}
          className="px-6 py-2.5 rounded-xl bg-[#0F9D58] text-white font-bold text-sm"
        >
          Add to Cart
        </button>
      </div>
    </div>
  );
};
