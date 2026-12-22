import React, { useState } from 'react';
import { Mail, MapPin, Phone, Send } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../services/api';

export const ContactView: React.FC = () => {
  const { siteSettings, notify } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/contact', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      setSent(true);
      notify('Message received', res.message, 'success');
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err: any) {
      notify('Error', err?.message || 'Unable to send message.', 'warning');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="text-center max-w-xl mx-auto mb-10">
        <h1 className="font-display text-3xl font-extrabold text-slate-900 dark:text-white">
          Contact Pak-Tajarat Support
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-2">
          Questions about an order, product sizing, or returns? Reach our team anytime.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-4">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 flex items-start gap-3">
            <Phone className="w-5 h-5 text-[#0F9D58] shrink-0 mt-0.5" />
            <div className="text-sm">
              <div className="font-bold">Helpline & WhatsApp</div>
              <a
                href={`https://wa.me/${siteSettings.whatsappNumber.replace(/\D/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-600 dark:text-zinc-300 tabular-nums hover:text-[#0F9D58] transition-colors"
              >
                {siteSettings.contactPhone}
              </a>
            </div>
          </div>
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 flex items-start gap-3">
            <Mail className="w-5 h-5 text-[#0F9D58] shrink-0 mt-0.5" />
            <div className="text-sm">
              <div className="font-bold">Customer Support Email</div>
              <a
                href={`mailto:${siteSettings.contactEmail}`}
                className="text-slate-600 dark:text-zinc-300 hover:text-[#0F9D58] transition-colors break-all"
              >
                {siteSettings.contactEmail}
              </a>
            </div>
          </div>
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-5 flex items-start gap-3">
            <MapPin className="w-5 h-5 text-[#0F9D58] shrink-0 mt-0.5" />
            <div className="text-sm">
              <div className="font-bold">Head Office</div>
              <div className="text-slate-600 dark:text-zinc-300">{siteSettings.address}</div>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="md:col-span-7 bg-white dark:bg-zinc-900 rounded-2xl border border-slate-200 dark:border-zinc-800 p-6 space-y-4"
        >
          {sent && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-[#0F9D58] text-xs font-semibold">
              Inquiry sent! Our support team will reply shortly.
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your Name *"
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address *"
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone Number"
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
            />
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject / Order # *"
              className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
            />
          </div>
          <textarea
            required
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="How can we help you today?"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-transparent text-sm"
          />
          <button
            type="submit"
            disabled={sending}
            className="px-6 py-2.5 rounded-xl bg-[#0F9D58] hover:bg-[#0B7B44] text-white font-display font-bold text-sm inline-flex items-center gap-2"
          >
            <Send className="w-4 h-4" />
            <span>{sending ? 'Sending...' : 'Send Message'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
