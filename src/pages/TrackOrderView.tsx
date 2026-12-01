import React, { useState } from 'react';
import { CheckCircle2, Clock, PackageSearch, Truck } from 'lucide-react';
import { apiRequest } from '../services/api';

const PRIMARY_STAGES = [
  'Pending',
  'Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
];

export const TrackOrderView: React.FC = () => {
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [orderResult, setOrderResult] = useState<any | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderNumber.trim()) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const qs = phone.trim() ? `?phone=${encodeURIComponent(phone.trim())}` : '';
      const res = await apiRequest<{ order: any }>(
        `/api/orders/track/${encodeURIComponent(orderNumber.trim())}${qs}`
      );
      setOrderResult(res.order);
    } catch (err: any) {
      setOrderResult(null);
      setErrorMsg(err?.message || 'Order not found.');
    } finally {
      setLoading(false);
    }
  };

  const currentStageIndex = orderResult ? PRIMARY_STAGES.indexOf(orderResult.status) : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="text-center max-w-xl mx-auto mb-8">
        <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-[#0F9D58] flex items-center justify-center mx-auto mb-3">
          <PackageSearch className="w-6 h-6" />
        </div>
        <h1 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">
          Track Your Pak-Tajarat Order
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-2">
          Enter your Order Number (e.g. <strong>PT-100242</strong>) to inspect live dispatch & courier updates.
        </p>
      </div>

      <form
        onSubmit={handleTrack}
        className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 shadow-sm grid grid-cols-1 sm:grid-cols-12 gap-3 mb-8"
      >
        <input
          type="text"
          required
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value)}
          placeholder="Order Number (e.g. PT-100242)"
          className="sm:col-span-5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm font-mono uppercase"
        />
        <input
          type="text"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Phone number (optional)"
          className="sm:col-span-4 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
        />
        <button
          type="submit"
          disabled={loading}
          className="sm:col-span-3 py-2.5 px-5 rounded-xl bg-[#0F9D58] hover:bg-[#0B7B44] text-white font-display font-bold text-sm transition-colors"
        >
          {loading ? 'Checking...' : 'Track Parcel'}
        </button>
      </form>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-300 text-sm font-medium text-center mb-6">
          {errorMsg}
        </div>
      )}

      {orderResult && (
        <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200 dark:border-zinc-800 p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-zinc-800 pb-5">
            <div>
              <div className="text-xs text-slate-500">Order Reference</div>
              <div className="font-display text-xl font-extrabold text-slate-900 dark:text-white font-mono">
                {orderResult.orderNumber}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                Placed on {orderResult.date} · Destination: {orderResult.city}, {orderResult.province}
              </div>
            </div>
            <div className="text-right">
              <span className="inline-block px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-[#0F9D58] text-xs font-bold">
                {orderResult.status}
              </span>
              {orderResult.trackingNumber && (
                <div className="text-xs text-slate-500 mt-1 font-mono">
                  {orderResult.courierName}: {orderResult.trackingNumber}
                </div>
              )}
            </div>
          </div>

          {/* 7-Step Visual Progress Bar for Active Fulfillment */}
          {currentStageIndex !== -1 ? (
            <div className="grid grid-cols-2 sm:grid-cols-7 gap-2">
              {PRIMARY_STAGES.map((stage, idx) => {
                const done = idx <= currentStageIndex;
                return (
                  <div
                    key={stage}
                    className={`p-2.5 rounded-xl border text-center ${
                      done
                        ? 'border-[#0F9D58] bg-emerald-50/70 dark:bg-emerald-950/30 text-[#0F9D58]'
                        : 'border-slate-100 dark:border-zinc-800 text-slate-400'
                    }`}
                  >
                    <div className="flex justify-center mb-1">
                      {done ? <CheckCircle2 className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                    </div>
                    <div className="text-[11px] font-bold leading-tight">{stage}</div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 text-sm font-semibold">
              Current Status: {orderResult.status}
            </div>
          )}

          {/* Timeline Logs */}
          {orderResult.statusHistory && orderResult.statusHistory.length > 0 && (
            <div className="space-y-3 pt-2">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#0F9D58]" />
                <span>Tracking Timeline</span>
              </h3>
              <div className="space-y-2.5 border-l-2 border-emerald-200 dark:border-emerald-900 pl-4 ml-2">
                {[...orderResult.statusHistory].reverse().map((entry: any, i: number) => (
                  <div key={i} className="text-xs">
                    <div className="font-bold text-slate-900 dark:text-white">{entry.status}</div>
                    <div className="text-slate-600 dark:text-zinc-300">{entry.note}</div>
                    <div className="text-[11px] text-slate-400">
                      {new Date(entry.timestamp).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
