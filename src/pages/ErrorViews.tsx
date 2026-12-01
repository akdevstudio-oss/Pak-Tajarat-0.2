import React from 'react';
import { useStore } from '../context/StoreContext';

export const NotFoundView: React.FC = () => {
  const { setCurrentView } = useStore();
  return (
    <div className="max-w-lg mx-auto px-4 py-24 text-center space-y-4">
      <div className="font-display text-5xl font-extrabold text-[#0F9D58]">404</div>
      <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Page Not Found</h1>
      <p className="text-sm text-slate-500">
        The page you requested could not be located on Pak-Tajarat.
      </p>
      <button
        type="button"
        onClick={() => setCurrentView('home', '/')}
        className="px-6 py-2.5 rounded-xl bg-[#0F9D58] text-white font-semibold text-sm"
      >
        Return to Homepage
      </button>
    </div>
  );
};

export const InternalServerErrorView: React.FC<{ error?: Error; resetError?: () => void }> = ({
  error,
  resetError,
}) => (
  <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
    <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
      Something went wrong
    </h1>
    <p className="text-sm text-slate-500">{error?.message || 'An unexpected error occurred.'}</p>
    {resetError && (
      <button
        type="button"
        onClick={resetError}
        className="px-5 py-2.5 rounded-xl bg-[#0F9D58] text-white font-semibold text-sm"
      >
        Reload Page
      </button>
    )}
  </div>
);
