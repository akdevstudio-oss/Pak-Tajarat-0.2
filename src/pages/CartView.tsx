import React, { useState } from 'react';
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const CartView: React.FC = () => {
  const {
    cart,
    updateCartQuantity,
    removeFromCart,
    cartSubtotal,
    cartShipping,
    couponDiscount,
    cartTotal,
    activeCoupon,
    applyCoupon,
    removeCoupon,
    setCurrentView,
    navigateToProduct,
  } = useStore();

  const [couponCodeInput, setCouponCodeInput] = useState('');
  const [couponFeedback, setCouponFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [applying, setApplying] = useState(false);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCodeInput.trim()) return;
    setApplying(true);
    const res = await applyCoupon(couponCodeInput);
    setCouponFeedback({ ok: res.ok, text: res.message });
    setApplying(false);
    if (res.ok) setCouponCodeInput('');
  };

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-zinc-900 flex items-center justify-center mx-auto mb-4">
          <ShoppingBag className="w-7 h-7 text-slate-400" />
        </div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Your shopping cart is empty
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-2 mb-6">
          Discover top-rated electronics, lawn suits, and home essentials with Cash on Delivery.
        </p>
        <button
          type="button"
          onClick={() => setCurrentView('products', '/products')}
          className="px-6 py-3 rounded-xl bg-[#0F9D58] hover:bg-[#0B7B44] text-white font-semibold text-sm"
        >
          Explore Products
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mb-8">
        Shopping Cart ({cart.reduce((s, c) => s + c.quantity, 0)} items)
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-4">
          {cart.map((item) => {
            const matchedVariant = item.product.variants?.find((v) => v.id === item.variantId);
            const unitPrice = matchedVariant?.price ?? item.product.price;
            return (
              <div
                key={`${item.product.id}-${item.variantId || 'default'}`}
                className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-4 sm:p-5 flex gap-4 items-center"
              >
                <img
                  src={item.product.image}
                  alt={item.product.name}
                  onClick={() => navigateToProduct(item.product)}
                  className="w-24 h-24 rounded-xl object-cover bg-slate-100 cursor-pointer shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => navigateToProduct(item.product)}
                    className="font-display font-bold text-slate-900 dark:text-white hover:text-[#0F9D58] text-left line-clamp-1"
                  >
                    {item.product.name}
                  </button>
                  <div className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                    {item.product.category}
                    {item.variantLabel ? ` · ${item.variantLabel}` : ''}
                  </div>
                  <div className="text-sm font-bold text-[#0F9D58] mt-1 tabular-nums">
                    Rs. {unitPrice.toLocaleString()}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-end sm:items-center gap-3">
                  <div className="inline-flex items-center border border-slate-200 dark:border-zinc-700 rounded-xl">
                    <button
                      type="button"
                      onClick={() =>
                        updateCartQuantity(item.product.id, item.quantity - 1, item.variantId || '')
                      }
                      className="p-2 hover:bg-slate-50 dark:hover:bg-zinc-800"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="px-3 text-sm font-bold tabular-nums">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateCartQuantity(item.product.id, item.quantity + 1, item.variantId || '')
                      }
                      className="p-2 hover:bg-slate-50 dark:hover:bg-zinc-800"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="text-right min-w-[92px]">
                    <div className="font-display font-extrabold text-slate-900 dark:text-white tabular-nums">
                      Rs. {(unitPrice * item.quantity).toLocaleString()}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeFromCart(item.product.id, item.variantId || '')}
                    className="p-2 text-slate-400 hover:text-rose-500"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="lg:col-span-4">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-6 space-y-5 sticky top-24">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              Order Summary
            </h2>

            {/* Coupon Box */}
            <form onSubmit={handleApplyCoupon} className="space-y-2">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={couponCodeInput}
                    onChange={(e) => setCouponCodeInput(e.target.value.toUpperCase())}
                    placeholder="Promo code (e.g. PAK10)"
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-xs uppercase font-semibold"
                  />
                </div>
                <button
                  type="submit"
                  disabled={applying}
                  className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-zinc-800 text-white text-xs font-bold hover:bg-[#0F9D58] transition-colors"
                >
                  Apply
                </button>
              </div>
              {couponFeedback && (
                <div className={`text-xs font-medium ${couponFeedback.ok ? 'text-[#0F9D58]' : 'text-rose-500'}`}>
                  {couponFeedback.text}
                </div>
              )}
              {activeCoupon && (
                <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-xs font-semibold text-[#0F9D58]">
                  <span>Applied: {activeCoupon.code}</span>
                  <button type="button" onClick={removeCoupon}>
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </form>

            <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-zinc-800 text-sm">
              <div className="flex justify-between text-slate-600 dark:text-zinc-300">
                <span>Subtotal</span>
                <span className="font-semibold tabular-nums">Rs. {cartSubtotal.toLocaleString()}</span>
              </div>
              {couponDiscount > 0 && (
                <div className="flex justify-between text-[#0F9D58]">
                  <span>Coupon Discount</span>
                  <span className="font-semibold tabular-nums">-Rs. {couponDiscount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600 dark:text-zinc-300">
                <span>Delivery Charges</span>
                <span className="font-semibold text-[#0F9D58] tabular-nums">
                  {cartShipping === 0 ? 'FREE' : `Rs. ${cartShipping.toLocaleString()}`}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-slate-100 dark:border-zinc-800 text-base font-extrabold text-slate-900 dark:text-white">
                <span>Payable Total</span>
                <span className="tabular-nums">Rs. {cartTotal.toLocaleString()}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCurrentView('checkout', '/checkout')}
              className="w-full py-3.5 px-5 rounded-xl bg-[#0F9D58] hover:bg-[#0B7B44] text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
