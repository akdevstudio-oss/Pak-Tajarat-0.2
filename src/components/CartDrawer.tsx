import React from 'react';
import { Minus, Plus, ShoppingBag, Trash2, Truck, X, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const CartDrawer: React.FC = () => {
  const {
    isCartDrawerOpen,
    setCartDrawerOpen,
    cart,
    updateCartQuantity,
    removeFromCart,
    cartSubtotal,
    cartShipping,
    siteSettings,
    setCurrentView,
  } = useStore();

  if (!isCartDrawerOpen) return null;

  const threshold = siteSettings.freeShippingThreshold || 2999;
  const remainingForFree = Math.max(0, threshold - cartSubtotal);
  const progress = Math.min(100, Math.round((cartSubtotal / threshold) * 100));

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
        onClick={() => setCartDrawerOpen(false)}
      />
      <div className="relative z-10 w-full max-w-md bg-white dark:bg-zinc-950 h-full shadow-2xl flex flex-col">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#0F9D58]" />
            <h2 className="font-display font-bold text-slate-900 dark:text-white text-lg">
              Shopping Bag
            </h2>
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              ({cart.reduce((s, c) => s + c.quantity, 0)} items)
            </span>
          </div>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800"
            aria-label="Close bag"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free Shipping Progress */}
        {cart.length > 0 && (
          <div className="px-5 py-3 bg-emerald-50/70 dark:bg-emerald-950/30 border-b border-emerald-100 dark:border-emerald-900/50">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-900 dark:text-emerald-200 mb-1.5">
              <Truck className="w-4 h-4 text-[#0F9D58]" />
              {remainingForFree === 0 ? (
                <span>You unlocked FREE nationwide delivery!</span>
              ) : (
                <span>
                  Add <strong className="tabular-nums">Rs. {remainingForFree.toLocaleString()}</strong> more for FREE shipping
                </span>
              )}
            </div>
            <div className="w-full h-1.5 bg-emerald-200/60 dark:bg-emerald-900 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0F9D58] rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-zinc-900 flex items-center justify-center mb-4">
                <ShoppingBag className="w-7 h-7 text-slate-400" />
              </div>
              <h3 className="font-display font-bold text-slate-900 dark:text-white mb-1">
                Your shopping bag is empty
              </h3>
              <p className="text-sm text-slate-500 dark:text-zinc-400 max-w-xs mb-6">
                Explore trending electronics, embroidered lawn suits, and homeware with Cash on Delivery.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  setCurrentView('products', '/products');
                }}
                className="px-5 py-2.5 rounded-xl bg-[#0F9D58] text-white font-semibold text-sm hover:bg-[#0B7B44] transition-colors"
              >
                Browse Products
              </button>
            </div>
          ) : (
            cart.map((item) => {
              const matchedVariant = item.product.variants?.find((v) => v.id === item.variantId);
              const unitPrice = matchedVariant?.price ?? item.product.price;
              return (
                <div
                  key={`${item.product.id}-${item.variantId || 'default'}`}
                  className="flex gap-3.5 pb-4 border-b border-slate-100 dark:border-zinc-800 last:border-0"
                >
                  <img
                    src={item.product.image}
                    alt={item.product.name}
                    className="w-20 h-20 rounded-xl object-cover bg-slate-100 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-2">
                        {item.product.name}
                      </h4>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.product.id, item.variantId || '')}
                        className="text-slate-400 hover:text-rose-500 p-1 shrink-0"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    {item.variantLabel && (
                      <div className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">{item.variantLabel}</div>
                    )}
                    <div className="mt-2.5 flex items-center justify-between">
                      <div className="inline-flex items-center border border-slate-200 dark:border-zinc-700 rounded-lg">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQuantity(item.product.id, item.quantity - 1, item.variantId || '')
                          }
                          className="p-1.5 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-bold tabular-nums">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQuantity(item.product.id, item.quantity + 1, item.variantId || '')
                          }
                          className="p-1.5 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                        Rs. {(unitPrice * item.quantity).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Drawer Footer */}
        {cart.length > 0 && (
          <div className="p-5 border-t border-slate-100 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/60 space-y-3">
            <div className="flex items-center justify-between text-sm text-slate-600 dark:text-zinc-300">
              <span>Subtotal</span>
              <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                Rs. {cartSubtotal.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm text-slate-600 dark:text-zinc-300">
              <span>Estimated Delivery</span>
              <span className="font-semibold text-[#0F9D58] tabular-nums">
                {cartShipping === 0 ? 'FREE' : `Rs. ${cartShipping.toLocaleString()}`}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  setCurrentView('cart', '/cart');
                }}
                className="py-2.5 px-4 rounded-xl border border-slate-300 dark:border-zinc-700 font-semibold text-sm text-slate-800 dark:text-white hover:bg-white dark:hover:bg-zinc-800 transition-colors"
              >
                View Cart
              </button>
              <button
                type="button"
                onClick={() => {
                  setCartDrawerOpen(false);
                  setCurrentView('checkout', '/checkout');
                }}
                className="py-2.5 px-4 rounded-xl bg-[#0F9D58] hover:bg-[#0B7B44] text-white font-semibold text-sm inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
