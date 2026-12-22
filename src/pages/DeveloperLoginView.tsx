import React, { useEffect, useState } from 'react';
import { motion, MotionConfig } from 'motion/react';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Logo } from '../components/Logo';
import { devApiRequest, setInMemoryDevToken } from '../services/api';

interface DevStatusResponse {
  setupRequired: boolean;
  envConfigured: boolean;
  panelManaged?: boolean;
  dbUnavailable?: boolean;
  persistentDb?: boolean;
  dbProvider?: string;
  authenticated: boolean;
  developer: { email: string } | null;
}

export const DeveloperLoginView: React.FC = () => {
  const { setCurrentView, siteSettings } = useStore();
  const [status, setStatus] = useState<DevStatusResponse | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    devApiRequest<DevStatusResponse>('/api/dev/status')
      .then((res) => {
        if (!active) return;
        setStatus(res);
        if (res.authenticated) {
          setCurrentView('dev-dashboard', '/21360/console');
        }
      })
      .catch(() => {
        if (!active) return;
        setStatus({ setupRequired: false, envConfigured: false, authenticated: false, developer: null });
      });
    return () => {
      active = false;
    };
  }, [setCurrentView]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (status?.setupRequired && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const endpoint = status?.setupRequired ? '/api/dev/setup' : '/api/dev/login';
      const res = await devApiRequest<{ token: string; developer: { email: string } }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      if (res.token) setInMemoryDevToken(res.token);
      setCurrentView('dev-dashboard', '/21360/console');
    } catch (err: any) {
      setError(err?.message || 'Verification failed. Access denied.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#080C14] text-slate-100 relative overflow-hidden flex items-center justify-center p-4 sm:p-6">
        {/* Subtle geometric hairline background grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.12) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(15,157,88,0.16),transparent_55%)]"
        />

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-[440px]"
        >
          <div className="bg-[#0E1525] border border-slate-800 rounded-2xl p-7 sm:p-8 shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <Logo
                logoType={siteSettings.logoType}
                logoImageUrl={siteSettings.logoImageUrl}
                storeName={siteSettings.storeName}
                darkText
                size="sm"
              />
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                /21360
              </span>
            </div>

            <div className="mb-6">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-400 mb-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{status?.setupRequired ? 'First-Time Developer Setup' : 'Restricted Access'}</span>
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-white">
                {status?.setupRequired ? 'Claim Developer Console' : 'Developer Security Console'}
              </h1>
              <p className="text-sm text-slate-400 mt-1.5 leading-relaxed">
                {status?.setupRequired
                  ? 'Create the master developer account to unlock threat monitoring, traffic analytics, and role controls. This setup locks permanently after completion.'
                  : 'Authorized engineering access only. Failed attempts are logged and rate-limited automatically.'}
              </p>
            </div>

            {status === null ? (
              <div className="py-10 text-center text-sm text-slate-400">
                Checking security status...
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {status.dbUnavailable && (
                  <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-700/60 text-xs text-amber-200 leading-relaxed">
                    Database is temporarily reconnecting. Setup is locked for safety — please wait a few seconds and refresh to sign in.
                  </div>
                )}
                {status.setupRequired && status.persistentDb === false && !status.dbUnavailable && (
                  <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-700/60 text-xs text-amber-200 leading-relaxed">
                    Database note: Connect <span className="font-mono text-white">MONGODB_URI</span> in Vercel Environment Variables so your one-time Developer account stays saved permanently across redeploys.
                  </div>
                )}
                <div>
                  <label htmlFor="dev-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                    Developer Email
                  </label>
                  <input
                    id="dev-email"
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="developer@pak-tajarat.store"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#090E1A] border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
                  />
                </div>

                <div>
                  <label htmlFor="dev-password" className="block text-xs font-medium text-slate-300 mb-1.5">
                    {status.setupRequired ? 'Master Password (min 8 chars)' : 'Password'}
                  </label>
                  <div className="relative">
                    <input
                      id="dev-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={status.setupRequired ? 8 : 1}
                      autoComplete={status.setupRequired ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter master password"
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-lg bg-[#090E1A] border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white transition-colors"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {status.setupRequired && (
                  <div>
                    <label htmlFor="dev-confirm" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Confirm Master Password
                    </label>
                    <input
                      id="dev-confirm"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter master password"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#090E1A] border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
                    />
                  </div>
                )}

                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-3 rounded-lg bg-red-950/50 border border-red-900/70 text-xs text-red-300"
                  >
                    {error}
                  </motion.div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#0F9D58] hover:bg-[#0c8549] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                >
                  {status.setupRequired ? <KeyRound className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  <span>
                    {submitting
                      ? 'Verifying...'
                      : status.setupRequired
                      ? 'Secure & Open Console'
                      : 'Sign In to Console'}
                  </span>
                </button>
              </form>
            )}

            <div className="mt-6 pt-5 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
              <button
                type="button"
                onClick={() => setCurrentView('home', '/')}
                className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Return to Storefront</span>
              </button>
              <span>Encrypted Session</span>
            </div>
          </div>
        </motion.div>
      </div>
    </MotionConfig>
  );
};
