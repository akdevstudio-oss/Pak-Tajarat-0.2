import React, { useState } from 'react';
import { Mail, MapPin, Phone, ShieldCheck, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Logo } from './Logo';
import { apiRequest } from '../services/api';

export const Footer: React.FC = () => {
  const { siteSettings, categories, setCurrentView, navigateToCategory, notify } = useStore();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/newsletter/subscribe', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      notify('Subscribed', res.message || 'Subscribed to Pak-Tajarat newsletter!', 'success');
      setEmail('');
    } catch (err: any) {
      notify('Notice', err?.message || 'Please check your email address.', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <footer className="bg-slate-950 text-slate-300 border-t border-slate-800/80">
      {/* Newsletter Banner Strip */}
      <div className="border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <h3 className="font-display text-lg font-bold text-white">
              Get Pak-Tajarat deals & new arrivals first
            </h3>
            <p className="text-sm text-slate-400 mt-0.5">
              Exclusive voucher codes and seasonal launches delivered straight to your inbox.
            </p>
          </div>
          <form onSubmit={handleSubscribe} className="w-full md:w-auto flex items-center gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              className="flex-1 md:w-72 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#0F9D58]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-[#0F9D58] hover:bg-[#0B7B44] text-white font-semibold text-sm inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>{submitting ? 'Joining...' : 'Subscribe'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Main Footer Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
        {/* Brand Column */}
        <div className="space-y-4">
          <Logo
            logoType={siteSettings.logoType}
            logoImageUrl={siteSettings.logoImageUrl}
            storeName={siteSettings.storeName}
            darkText
          />
          <p className="text-xs font-semibold text-emerald-400">
            {siteSettings.tagline}
          </p>
          <p className="text-xs leading-relaxed text-slate-400">
            {siteSettings.footerAbout}
          </p>
          <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-400">
            <ShieldCheck className="w-4 h-4" />
            <span>Direct Pak-Tajarat Storefront · Nationwide COD</span>
          </div>
        </div>

        {/* Shop Categories */}
        <div>
          <h4 className="font-display text-sm font-bold text-white mb-4">Shop Categories</h4>
          <ul className="space-y-2.5 text-xs">
            {categories.slice(0, 6).map((cat) => (
              <li key={cat.id}>
                <button
                  type="button"
                  onClick={() => navigateToCategory(cat.name)}
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  {cat.name}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Customer Care */}
        <div>
          <h4 className="font-display text-sm font-bold text-white mb-4">Customer Service</h4>
          <ul className="space-y-2.5 text-xs">
            <li>
              <button type="button" onClick={() => setCurrentView('track-order', '/track-order')} className="text-slate-400 hover:text-white">
                Track Your Order
              </button>
            </li>
            <li>
              <button type="button" onClick={() => setCurrentView('about', '/about')} className="text-slate-400 hover:text-white">
                About Pak-Tajarat
              </button>
            </li>
            <li>
              <button type="button" onClick={() => setCurrentView('refund', '/refund')} className="text-slate-400 hover:text-white">
                7-Day Return & Refund Policy
              </button>
            </li>
            <li>
              <button type="button" onClick={() => setCurrentView('faq', '/faq')} className="text-slate-400 hover:text-white">
                Shipping & FAQs
              </button>
            </li>
            <li>
              <button type="button" onClick={() => setCurrentView('privacy', '/privacy')} className="text-slate-400 hover:text-white">
                Privacy Policy
              </button>
            </li>
            <li>
              <button type="button" onClick={() => setCurrentView('terms', '/terms')} className="text-slate-400 hover:text-white">
                Terms & Conditions
              </button>
            </li>
          </ul>
        </div>

        {/* Contact Info */}
        <div>
          <h4 className="font-display text-sm font-bold text-white mb-4">Contact & Support</h4>
          <ul className="space-y-3 text-xs text-slate-400">
            <li className="flex items-start gap-2.5">
              <Phone className="w-4 h-4 text-[#0F9D58] shrink-0 mt-0.5" />
              <div>
                <a
                  href={`https://wa.me/${siteSettings.whatsappNumber.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-white font-semibold tabular-nums hover:text-emerald-400 transition-colors"
                >
                  {siteSettings.contactPhone}
                </a>
                <div>Mon–Sat, 9 AM – 9 PM PKT</div>
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <Mail className="w-4 h-4 text-[#0F9D58] shrink-0 mt-0.5" />
              <a
                href={`mailto:${siteSettings.contactEmail}`}
                className="hover:text-white transition-colors break-all"
              >
                {siteSettings.contactEmail}
              </a>
            </li>
            <li className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-[#0F9D58] shrink-0 mt-0.5" />
              <span>{siteSettings.address}</span>
            </li>
          </ul>
        </div>
      </div>

      {/* Bottom Copyright Bar */}
      <div className="border-t border-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div>
            © {new Date().getFullYear()} {siteSettings.storeName}. All rights reserved.
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setCurrentView('contact', '/contact')}
              className="hover:text-slate-300"
            >
              Help Center
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
