import React from 'react';
import {
  ArrowRight,
  BadgeCheck,
  HeartHandshake,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import heroImage from '../assets/images/hero_pak_electronics_1796164385183.jpg';
import fashionImage from '../assets/images/prod_fashion_shawl_1796164386445.jpg';
import techImage from '../assets/images/prod_smartwatch_s4_1796164386059.jpg';
import homeImage from '../assets/images/prod_kitchen_ceramic_1796164387086.jpg';
import beautyImage from '../assets/images/prod_beauty_serum_1796164387291.jpg';

export const AboutView: React.FC = () => {
  const { staticPages, siteSettings, setCurrentView } = useStore();
  const page = staticPages.find((item) => item.slug === 'about');
  const storeName = siteSettings.storeName || 'Pak-Tajarat';

  const values = [
    {
      icon: <BadgeCheck className="h-5 w-5" />,
      title: 'Thoughtful selection',
      description: 'A growing mix of useful products across everyday shopping categories.',
    },
    {
      icon: <ShieldCheck className="h-5 w-5" />,
      title: 'A shopping experience you can trust',
      description: 'Clear product information and straightforward support throughout your order.',
    },
    {
      icon: <Truck className="h-5 w-5" />,
      title: 'Shopping across Pakistan',
      description: 'Convenient online shopping with delivery options shown at checkout.',
    },
    {
      icon: <HeartHandshake className="h-5 w-5" />,
      title: 'Customer-first service',
      description: 'We aim to make browsing, ordering and getting help feel simple.',
    },
  ];

  const categories = [
    { name: 'Fashion & Accessories', image: fashionImage, alt: 'Fashion and accessories collection' },
    { name: 'Electronics', image: techImage, alt: 'Modern smartwatch and electronics' },
    { name: 'Home & Kitchen', image: homeImage, alt: 'Home and kitchen essentials' },
    { name: 'Beauty & Care', image: beautyImage, alt: 'Beauty and personal care product' },
  ];

  return (
    <div className="bg-white dark:bg-zinc-950">
      <section className="relative isolate overflow-hidden bg-[#071b14] text-white">
        <div className="absolute inset-0 -z-10">
          <img
            src={heroImage}
            alt=""
            className="h-full w-full object-cover opacity-25"
            aria-hidden="true"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#061a12] via-[#08251a]/95 to-[#08251a]/55" />
        </div>
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.05fr_.95fr] lg:px-8 lg:py-24">
          <div className="max-w-2xl">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-3.5 py-2 text-xs font-bold uppercase tracking-[0.16em] text-emerald-200">
              <Sparkles className="h-4 w-4" />
              Get to know us
            </div>
            <h1 className="font-display text-4xl font-black leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Shopping made
              <span className="block text-[#83d9a7]">simple and meaningful.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-8 text-emerald-50/80 sm:text-lg">
              {siteSettings.tagline || 'Discover the things you love, all in one place.'}
              {' '}Explore a growing collection of fashion, electronics, home essentials, beauty and more at {storeName}.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => setCurrentView('products', '/products')}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F9D58] px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-950/25 transition hover:-translate-y-0.5 hover:bg-[#0b874b]"
              >
                Explore the store <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentView('contact', '/contact')}
                className="inline-flex items-center justify-center rounded-xl border border-white/25 bg-white/5 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-white/10"
              >
                Contact our team
              </button>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-xl">
            <div className="absolute -inset-4 rounded-[2rem] bg-emerald-300/10 blur-2xl" />
            <div className="relative overflow-hidden rounded-[1.7rem] border border-white/15 bg-white/10 p-2 shadow-2xl backdrop-blur-sm">
              <img
                src={heroImage}
                alt="A selection of modern products available through Pak-Tajarat"
                className="h-72 w-full rounded-[1.2rem] object-cover sm:h-96"
              />
              <div className="absolute bottom-5 left-5 right-5 rounded-2xl border border-white/15 bg-[#071b14]/85 p-4 backdrop-blur-md sm:bottom-7 sm:left-7 sm:right-7">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-emerald-400/15 p-3 text-emerald-200">
                    <ShoppingBag className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="font-display text-base font-extrabold text-white">{storeName}</p>
                    <p className="mt-0.5 text-xs text-emerald-50/70">Discover more. Shop with confidence.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-[.85fr_1.15fr] lg:gap-16">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0F9D58]">Our story</p>
            <h2 className="mt-3 font-display text-3xl font-black leading-tight text-slate-900 dark:text-white sm:text-4xl">
              One destination for the things that make everyday life better.
            </h2>
            <div className="mt-5 h-1 w-16 rounded-full bg-[#0F9D58]" />
          </div>
          <div className="space-y-4 text-sm leading-8 text-slate-600 dark:text-zinc-300 sm:text-base">
            <p>
              {page?.content?.trim() ||
                `${storeName} is a Pakistani online shopping destination built around convenience, variety and a straightforward customer experience. We bring together products from everyday categories so you can discover useful finds in one place.`}
            </p>
            <p>
              From personal style and technology to home essentials and beauty, our aim is to make online shopping feel clear and convenient. We keep working to improve the way you explore products, place orders and connect with our support team.
            </p>
          </div>
        </div>
      </section>

      <section className="border-y border-slate-100 bg-[#f7faf8] py-16 dark:border-zinc-800 dark:bg-zinc-900/50 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-10 max-w-2xl text-center">
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0F9D58]">Explore our world</p>
            <h2 className="mt-3 font-display text-3xl font-black text-slate-900 dark:text-white sm:text-4xl">
              More to discover, all in one store.
            </h2>
            <p className="mt-3 text-sm leading-7 text-slate-500 dark:text-zinc-400">
              Browse a growing range of products for your style, your space and your everyday routine.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5">
            {categories.map((category) => (
              <button
                key={category.name}
                type="button"
                onClick={() => setCurrentView('products', '/products')}
                className="group overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="overflow-hidden">
                  <img
                    src={category.image}
                    alt={category.alt}
                    loading="lazy"
                    className="aspect-[4/4.2] w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 p-3.5 sm:p-4">
                  <span className="text-xs font-extrabold text-slate-800 dark:text-zinc-100 sm:text-sm">{category.name}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[#0F9D58] transition group-hover:translate-x-1" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto mb-10 max-w-2xl text-center">
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-[#0F9D58]">What matters to us</p>
          <h2 className="mt-3 font-display text-3xl font-black text-slate-900 dark:text-white sm:text-4xl">
            A better experience at every step.
          </h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {values.map((value) => (
            <div
              key={value.title}
              className="rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-emerald-200 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-emerald-900"
            >
              <div className="mb-5 inline-flex rounded-xl bg-emerald-50 p-3 text-[#0F9D58] dark:bg-emerald-950/50 dark:text-emerald-400">
                {value.icon}
              </div>
              <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">{value.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-zinc-400">{value.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 overflow-hidden rounded-3xl bg-gradient-to-r from-[#087342] to-[#0F9D58] px-6 py-9 text-white shadow-xl shadow-emerald-900/10 sm:px-10 sm:py-12 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-emerald-100">
              <PackageCheck className="h-4 w-4" /> Your next great find is waiting
            </div>
            <h2 className="font-display text-2xl font-black sm:text-3xl">Ready to discover something you love?</h2>
            <p className="mt-2 text-sm leading-6 text-emerald-50/85">
              Explore the latest products and find something that fits your everyday needs.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCurrentView('products', '/products')}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-extrabold text-[#087342] transition hover:-translate-y-0.5 hover:bg-emerald-50"
          >
            Start shopping <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    </div>
  );
};
