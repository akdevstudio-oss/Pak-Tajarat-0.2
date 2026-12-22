import React, { useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const AppInstallModal: React.FC = () => {
  const { isAppInstallModalOpen, setAppInstallModalOpen, siteSettings } = useStore();
  const { canNativeInstall, isInstalled, isIOS, triggerInstall } = usePWAInstall();
  const [statusMessage, setStatusMessage] = useState<string>('');

  if (!isAppInstallModalOpen) return null;

  const handleInstallClick = async () => {
    const result = await triggerInstall();
    if (result === 'accepted') {
      setStatusMessage('Pak-Tajarat App installed! Check your home screen or desktop.');
    } else if (result === 'manual') {
      setStatusMessage('Use your browser menu ("Add to Home Screen" or "Install App") to install Pak-Tajarat.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
        onClick={() => setAppInstallModalOpen(false)}
      />
      <div className="relative z-10 w-full max-w-md bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-zinc-800 overflow-hidden">
        <div className="hero-mesh-bg px-6 py-6 text-white relative">
          <button
            type="button"
            onClick={() => setAppInstallModalOpen(false)}
            className="absolute top-4 right-4 p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-3.5 mb-2">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white p-1 shadow-md shrink-0">
              <img
                src={siteSettings.logoImageUrl || '/assets/aistudio/PakTijarat_Marketplace_Logo_348fa531.png'}
                alt={siteSettings.storeName}
                className="h-full w-full object-contain rounded-xl"
                referrerPolicy="no-referrer"
              />
            </span>
            <div>
              <h3 className="font-display text-xl font-bold leading-tight">
                Get the {siteSettings.storeName} App
              </h3>
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-200 mt-0.5">
                <Smartphone className="w-3.5 h-3.5 text-[#7ED321]" />
                <span>Android, iPhone &amp; Desktop Web App</span>
              </div>
            </div>
          </div>
          <p className="text-sm text-slate-200 mt-2">
            Shop faster with instant order tracking &amp; quick home-screen access.
          </p>
        </div>

        <div className="p-6 space-y-4">
          {isInstalled ? (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-sm font-medium">
              <CheckCircle2 className="w-5 h-5 text-[#0F9D58] shrink-0" />
              <span>Pak-Tajarat is already installed on this device.</span>
            </div>
          ) : canNativeInstall ? (
            <button
              type="button"
              onClick={handleInstallClick}
              className="w-full py-3 px-4 rounded-xl bg-[#0F9D58] hover:bg-[#0B7B44] text-white font-display font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Install Pak-Tajarat App Now</span>
            </button>
          ) : isIOS ? (
            <div className="space-y-3 text-sm text-slate-700 dark:text-zinc-300 bg-slate-50 dark:bg-zinc-950 p-4 rounded-xl border border-slate-200 dark:border-zinc-800">
              <div className="font-bold text-slate-900 dark:text-white">Install on iPhone / iPad (Safari):</div>
              <ol className="list-decimal list-inside space-y-1.5 text-xs leading-relaxed">
                <li className="flex items-center gap-1.5">
                  Tap the <Share className="w-3.5 h-3.5 inline text-[#0F9D58]" /> <strong>Share</strong> icon in Safari toolbar.
                </li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> to launch Pak-Tajarat like a native app.</li>
              </ol>
            </div>
          ) : (
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleInstallClick}
                className="w-full py-3 px-4 rounded-xl bg-[#0F9D58] hover:bg-[#0B7B44] text-white font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Install via Browser</span>
              </button>
              <p className="text-xs text-slate-500 dark:text-zinc-400 text-center leading-relaxed">
                In Chrome or Edge, click the <strong>Install</strong> icon in the address bar or open browser menu → <strong>Add to Home Screen</strong>.
              </p>
            </div>
          )}

          {statusMessage && (
            <div className="text-xs text-center font-medium text-[#0F9D58] bg-emerald-50 dark:bg-emerald-950/40 p-2.5 rounded-lg">
              {statusMessage}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
