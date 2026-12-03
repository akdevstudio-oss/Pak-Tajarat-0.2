import React, { useEffect, useState } from 'react';
import { ArrowLeft, Lock, Mail, ShieldCheck, User as UserIcon } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../services/api';
import { Logo } from '../components/Logo';

export const AdminLoginView: React.FC = () => {
  const { loginAdmin, claimFirstAdmin, setCurrentView, siteSettings } = useStore();

  const [checkingStatus, setCheckingStatus] = useState(true);
  const [hasAdmin, setHasAdmin] = useState(true);
  const [dbConnected, setDbConnected] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [fullName, setFullName] = useState('Pak-Tajarat Super Admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    apiRequest<{
      hasAdmin: boolean;
      dbConnected?: boolean;
      dbMessage?: string;
      adminEmail?: string;
    }>('/api/auth/admin-status')
      .then((res) => {
        setHasAdmin(res.hasAdmin);
        setDbConnected(res.dbConnected ?? true);
        setStatusMessage(res.dbMessage || '');
        if (res.adminEmail) setEmail(res.adminEmail);
      })
      .catch((err: any) => {
        setHasAdmin(true);
        setDbConnected(false);
        setStatusMessage(err?.message || 'Could not verify the production database.');
      })
      .finally(() => setCheckingStatus(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      if (!hasAdmin) {
        await claimFirstAdmin({ fullName, email, password });
      } else {
        await loginAdmin(email, password);
      }
      setCurrentView('admin-dashboard', '/admin/dashboard');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <Logo logoType={siteSettings.logoType} logoImageUrl={siteSettings.logoImageUrl} storeName={siteSettings.storeName} darkText />
          <button
            type="button"
            onClick={() => setCurrentView('home', '/')}
            className="text-xs font-semibold text-slate-400 hover:text-white inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Store</span>
          </button>
        </div>

        <div className="bg-slate-900 rounded-3xl border border-slate-800 p-7 sm:p-8 shadow-2xl space-y-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-semibold mb-3">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{hasAdmin ? 'Role-Protected Admin Console' : 'First-Time Admin Setup'}</span>
            </div>
            <h1 className="font-display text-2xl font-extrabold text-white">
              {checkingStatus
                ? 'Checking security status...'
                : hasAdmin
                ? 'Pak-Tajarat Store Admin'
                : 'Claim Super Admin Access'}
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              {hasAdmin
                ? 'Sign in with your administrator or staff credentials to manage inventory, orders, and storefront content.'
                : 'No administrator exists yet. Create the primary Super Admin account to lock down store management.'}
            </p>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          {!checkingStatus && !dbConnected && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
              <strong className="block mb-1">Admin login is temporarily unavailable</strong>
              The 0.2 production database is not connected. Sign-in and first-time admin setup are disabled so an account is not accidentally created in temporary memory.
              {statusMessage && <span className="block mt-2 text-amber-100/80">{statusMessage}</span>}
            </div>
          )}

          {!checkingStatus && dbConnected && (
            <form onSubmit={handleSubmit} className="space-y-4">
              {!hasAdmin && (
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Administrator Name
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-[#0F9D58]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Admin Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@paktajarat.pk"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-[#0F9D58]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={hasAdmin ? 1 : 8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={hasAdmin ? 'Enter password' : 'Minimum 8 characters'}
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-[#0F9D58]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#0F9D58] hover:bg-[#0B7B44] text-white font-display font-bold text-sm transition-colors"
              >
                {loading
                  ? 'Verifying...'
                  : hasAdmin
                  ? 'Sign In to Dashboard'
                  : 'Create Super Admin & Continue'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
