import React from 'react';
import { ShieldCheck, Truck, RotateCcw } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const AboutView: React.FC = () => {
  const { staticPages, siteSettings, setCurrentView } = useStore();
  const page = staticPages.find((p) => p.slug === 'about');

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="hero-mesh-bg rounded-3xl p-8 sm:p-12 text-white">
        <div className="text-xs font-bold uppercase tracking-wider text-[#7ED321] mb-2">
          Official Single-Vendor Store
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold">
          {page?.title || `About ${siteSettings.storeName}`}
        </h1>
        <p className="text-sm sm:text-base text-slate-200 mt-3 max-w-2xl leading-relaxed">
          {siteSettings.tagline}
        </p>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-6 sm:p-8 space-y-4 text-sm text-slate-700 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
        {page?.content}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <ShieldCheck className="w-6 h-6 text-[#0F9D58] mb-3" />
          <h3 className="font-display font-bold text-slate-900 dark:text-white mb-1">Direct Quality Control</h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Every parcel ships directly from Pak-Tajarat shelves—never third-party drop-shipped.
          </p>
        </div>
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <Truck className="w-6 h-6 text-[#0F9D58] mb-3" />
          <h3 className="font-display font-bold text-slate-900 dark:text-white mb-1">Nationwide COD</h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Delivered across 120+ Pakistani cities in 2–5 working days via TCS & Leopards.
          </p>
        </div>
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
          <RotateCcw className="w-6 h-6 text-[#0F9D58] mb-3" />
          <h3 className="font-display font-bold text-slate-900 dark:text-white mb-1">7-Day Easy Returns</h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Fast exchange or full refund if anything arrives damaged or unexpected.
          </p>
        </div>
      </div>

      <div className="text-center">
        <button
          type="button"
          onClick={() => setCurrentView('products', '/products')}
          className="px-6 py-3 rounded-xl bg-[#0F9D58] hover:bg-[#0B7B44] text-white font-display font-bold text-sm"
        >
          Browse Our Storefront
        </button>
      </div>
    </div>
  );
};
