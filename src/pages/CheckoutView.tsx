import React, { useMemo, useState } from 'react';
import { Banknote, CheckCircle2, Lock, Printer, ShieldCheck, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../services/api';
import { Order } from '../shared/types';

const PROVINCES = [
  'Punjab',
  'Sindh',
  'Khyber Pakhtunkhwa',
  'Islamabad Capital Territory',
  'Balochistan',
  'Azad Kashmir',
  'Gilgit-Baltistan',
];

export const CheckoutView: React.FC = () => {
  const {
    cart,
    cartSubtotal,
    cartShipping,
    couponDiscount,
    cartTotal,
    activeCoupon,
    currentUser,
    clearCart,
    refreshStorefront,
    refreshCustomerOrders,
    setCurrentView,
    lastPlacedOrder,
    setLastPlacedOrder,
  } = useStore();

  const defaultAddr = currentUser?.addresses?.[0];
  const [fullName, setFullName] = useState(defaultAddr?.fullName || currentUser?.fullName || '');
  const [phone, setPhone] = useState(defaultAddr?.phone || currentUser?.phone || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [city, setCity] = useState(defaultAddr?.city || '');
  const [province, setProvince] = useState(defaultAddr?.province || 'Punjab');
  const [addressLine, setAddressLine] = useState(defaultAddr?.addressLine || '');
  const [zipCode, setZipCode] = useState(defaultAddr?.zipCode || '');
  const [orderNotes, setOrderNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(lastPlacedOrder);

  const idempotencyKey = useMemo(
    () => `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    []
  );

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0 || submitting) return;
    setErrorMsg('');
    setSubmitting(true);

    try {
      const payload = {
        items: cart.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
          variantId: item.variantId || undefined,
        })),
        shippingAddress: {
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          city: city.trim(),
          province,
          addressLine: addressLine.trim(),
          zipCode: zipCode.trim(),
        },
        couponCode: activeCoupon?.code || '',
        orderNotes: orderNotes.trim(),
        paymentMethod: 'Cash on Delivery',
        idempotencyKey,
      };

      const res = await apiRequest<{ order: Order }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      setConfirmedOrder(res.order);
      setLastPlacedOrder(res.order);
      clearCart();
      refreshStorefront();
      refreshCustomerOrders();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not place order. Please review your details.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200 dark:border-zinc-800 p-6 sm:p-10 shadow-lg space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-zinc-800 pb-6">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-[#0F9D58] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#0F9D58]">
                  Order Confirmed
                </div>
                <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                  Thank you, {confirmedOrder.shippingAddress.fullName}!
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Order Number:{' '}
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {confirmedOrder.orderNumber}
                  </strong>{' '}
                  · {confirmedOrder.paymentMethod}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-zinc-800"
            >
              <Printer className="w-4 h-4" />
              <span>Print Receipt</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50 dark:bg-zinc-950/60 p-4 rounded-2xl">
            <div>
              <div className="font-bold text-slate-500 uppercase mb-1">Delivery Address</div>
              <div className="font-semibold text-slate-900 dark:text-white">
                {confirmedOrder.shippingAddress.fullName} ({confirmedOrder.shippingAddress.phone})
              </div>
              <div className="text-slate-600 dark:text-zinc-300 mt-0.5">
                {confirmedOrder.shippingAddress.addressLine}, {confirmedOrder.shippingAddress.city},{' '}
                {confirmedOrder.shippingAddress.province}
              </div>
            </div>
            <div>
              <div className="font-bold text-slate-500 uppercase mb-1">Payment Summary</div>
              <div className="text-slate-700 dark:text-zinc-300">
                Method: <strong>{confirmedOrder.paymentMethod}</strong>
              </div>
              <div className="text-slate-900 dark:text-white font-extrabold text-base mt-1 tabular-nums">
                Pay on Delivery: Rs. {confirmedOrder.total.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">Items Ordered</h3>
            {confirmedOrder.items.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between text-sm py-2 border-b border-slate-100 dark:border-zinc-800 last:border-0">
                <div className="flex items-center gap-3">
                  <img src={item.image} alt="" className="w-11 h-11 rounded-lg object-cover bg-slate-100" />
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{item.name}</div>
                    <div className="text-xs text-slate-500">
                      Qty: {item.quantity} {item.variantLabel ? `· ${item.variantLabel}` : ''}
                    </div>
                  </div>
                </div>
                <div className="font-bold tabular-nums">
                  Rs. {(item.unitPrice * item.quantity).toLocaleString()}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCurrentView('track-order', '/track-order')}
              className="px-5 py-2.5 rounded-xl bg-[#0F9D58] hover:bg-[#0B7B44] text-white text-sm font-bold"
            >
              Track Order Status
            </button>
            <button
              type="button"
              onClick={() => {
                setLastPlacedOrder(null);
                setConfirmedOrder(null);
                setCurrentView('products', '/products');
              }}
              className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 text-sm font-semibold"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="font-display text-xl font-bold mb-2">Nothing in your checkout bag</h1>
        <p className="text-sm text-slate-500 mb-6">Add products to your cart before proceeding to checkout.</p>
        <button
          type="button"
          onClick={() => setCurrentView('products', '/products')}
          className="px-5 py-2.5 rounded-xl bg-[#0F9D58] text-white text-sm font-semibold"
        >
          Browse Storefront
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mb-8">
        Secure Cash on Delivery Checkout
      </h1>

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Customer Shipping Details */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-6 space-y-4">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              Delivery Details
            </h2>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 text-xs font-semibold">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Muhammad Usman"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                  Mobile Phone (for Courier Call) *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="03XX-XXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                  Email (Optional for receipt)
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                  Province *
                </label>
                <select
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                >
                  {PROVINCES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                  City *
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Lahore, Karachi, Islamabad..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                  Postal Code (Optional)
                </label>
                <input
                  type="text"
                  value={zipCode}
                  onChange={(e) => setZipCode(e.target.value)}
                  placeholder="e.g. 54000"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                Complete Street Address & House/Flat Number *
              </label>
              <textarea
                required
                rows={2}
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                placeholder="House #, Street #, Sector / Phase / Nearest Landmark"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-zinc-300 mb-1">
                Order Notes (Optional)
              </label>
              <input
                type="text"
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="Delivery timing preference or gate instructions"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
              />
            </div>
          </div>

          {/* Payment Method */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-6">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white mb-4">
              Payment Method
            </h2>
            <div className="p-4 rounded-xl border-2 border-[#0F9D58] bg-emerald-50/50 dark:bg-emerald-950/30 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Banknote className="w-6 h-6 text-[#0F9D58]" />
                <div>
                  <div className="font-display font-bold text-sm text-slate-900 dark:text-white">
                    Cash on Delivery (COD)
                  </div>
                  <div className="text-xs text-slate-500 dark:text-zinc-400">
                    Pay in cash directly to the TCS / Leopards rider upon parcel delivery.
                  </div>
                </div>
              </div>
              <ShieldCheck className="w-5 h-5 text-[#0F9D58]" />
            </div>
          </div>
        </div>

        {/* Server-Verified Order Summary */}
        <div className="lg:col-span-5">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200/80 dark:border-zinc-800 p-6 space-y-5 sticky top-24">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              Order Summary
            </h2>

            <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
              {cart.map((item) => {
                const matchedVariant = item.product.variants?.find((v) => v.id === item.variantId);
                const unitPrice = matchedVariant?.price ?? item.product.price;
                return (
                  <div key={`${item.product.id}-${item.variantId || ''}`} className="flex items-center gap-3 text-sm">
                    <img src={item.product.image} alt="" className="w-12 h-12 rounded-lg object-cover bg-slate-100 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-white truncate">
                        {item.product.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        Qty: {item.quantity} {item.variantLabel ? `· ${item.variantLabel}` : ''}
                      </div>
                    </div>
                    <div className="font-bold tabular-nums">
                      Rs. {(unitPrice * item.quantity).toLocaleString()}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-zinc-800 text-sm">
              <div className="flex justify-between text-slate-600 dark:text-zinc-300">
                <span>Subtotal</span>
                <span className="font-semibold tabular-nums">Rs. {cartSubtotal.toLocaleString()}</span>
              </div>
              {couponDiscount > 0 && (
                <div className="flex justify-between text-[#0F9D58]">
                  <span>Coupon ({activeCoupon?.code})</span>
                  <span className="font-semibold tabular-nums">-Rs. {couponDiscount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600 dark:text-zinc-300">
                <span className="inline-flex items-center gap-1">
                  <Truck className="w-3.5 h-3.5" />
                  Delivery
                </span>
                <span className="font-semibold text-[#0F9D58] tabular-nums">
                  {cartShipping === 0 ? 'FREE' : `Rs. ${cartShipping.toLocaleString()}`}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-slate-100 dark:border-zinc-800 text-lg font-extrabold text-slate-900 dark:text-white">
                <span>Total Payable (COD)</span>
                <span className="tabular-nums">Rs. {cartTotal.toLocaleString()}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-5 rounded-xl bg-[#0F9D58] hover:bg-[#0B7B44] disabled:bg-slate-300 text-white font-display font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Lock className="w-4 h-4" />
              <span>{submitting ? 'Confirming Order...' : 'Place Cash on Delivery Order'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
