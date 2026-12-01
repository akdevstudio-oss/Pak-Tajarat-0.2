import React from 'react';
import { useStore } from '../context/StoreContext';

const PolicyTemplate: React.FC<{ slug: string; fallbackTitle: string }> = ({ slug, fallbackTitle }) => {
  const { staticPages } = useStore();
  const page = staticPages.find((p) => p.slug === slug);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-slate-200 dark:border-zinc-800 p-6 sm:p-10 space-y-5">
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
          {page?.title || fallbackTitle}
        </h1>
        <div className="text-sm text-slate-700 dark:text-zinc-300 leading-relaxed whitespace-pre-line">
          {page?.content || 'Policy details are managed via the Pak-Tajarat Admin Website Settings.'}
        </div>
      </div>
    </div>
  );
};

export const PrivacyView: React.FC = () => <PolicyTemplate slug="privacy" fallbackTitle="Privacy Policy" />;
export const TermsView: React.FC = () => <PolicyTemplate slug="terms" fallbackTitle="Terms & Conditions" />;
export const RefundView: React.FC = () => <PolicyTemplate slug="refund" fallbackTitle="7-Day Return & Refund Policy" />;
export const FaqView: React.FC = () => <PolicyTemplate slug="faq" fallbackTitle="Frequently Asked Questions" />;
