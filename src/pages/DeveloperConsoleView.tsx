import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import {
  Activity,
  Ban,
  Bug,
  CheckCircle2,
  Download,
  ExternalLink,
  Globe,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Package,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useStore } from '../context/StoreContext';
import { Logo } from '../components/Logo';
import { clearInMemoryDevToken, devApiRequest, setInMemoryDevToken } from '../services/api';
import { DevAccessTab } from '../components/developer/DevAccessTab';
import { DevProductsTab } from '../components/developer/DevProductsTab';
import { DevErrorsTab } from '../components/developer/DevErrorsTab';
import { DevGuardianTab } from '../components/developer/DevGuardianTab';

type DevTab = 'overview' | 'guardian' | 'traffic' | 'threats' | 'errors' | 'access' | 'products' | 'security';
type TimeRange = '24h' | '7d' | '30d' | 'all';

const CHART_COLORS = ['#0F9D58', '#3B82F6', '#F59E0B', '#A855F7', '#EC4899', '#14B8A6', '#64748B'];

export const DeveloperConsoleView: React.FC = () => {
  const { setCurrentView, siteSettings, refreshStorefront } = useStore();
  const [activeTab, setActiveTab] = useState<DevTab>('overview');
  const [range, setRange] = useState<TimeRange>('7d');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [guardianPendingCount, setGuardianPendingCount] = useState(0);
  const [toast, setToast] = useState<{ title: string; msg: string; type: 'info' | 'success' | 'warning' } | null>(null);

  // Threat filters & IP blocking
  const [severityFilter, setSeverityFilter] = useState<string>('all');
  const [threatSearch, setThreatSearch] = useState('');
  const [trafficSearch, setTrafficSearch] = useState('');
  const [blockIpInput, setBlockIpInput] = useState('');
  const [blockReason, setBlockReason] = useState('Suspicious activity');
  const [blockHours, setBlockHours] = useState('24');

  // Developer email & password change
  const [newDevEmail, setNewDevEmail] = useState('');
  const [currDevPass, setCurrDevPass] = useState('');
  const [newDevPass, setNewDevPass] = useState('');

  const notify = useCallback((title: string, msg: string, type: 'info' | 'success' | 'warning' = 'success') => {
    setToast({ title, msg, type });
    setTimeout(() => setToast(null), 3200);
  }, []);

  const loadData = useCallback(
    async (quiet = false) => {
      if (quiet) setRefreshing(true);
      try {
        const res = await devApiRequest(`/api/dev/overview?range=${range}`);
        setData(res);
      } catch {
        clearInMemoryDevToken();
        setCurrentView('dev-login', '/21360');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [range, setCurrentView]
  );

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLogout = async () => {
    await devApiRequest('/api/dev/logout', { method: 'POST' }).catch(() => undefined);
    clearInMemoryDevToken();
    setCurrentView('dev-login', '/21360');
  };

  const handleBlockIp = async (ip: string, reason = 'Blocked from Threat Monitor', hours: number | null = 24) => {
    try {
      await devApiRequest('/api/dev/blocked-ips', {
        method: 'POST',
        body: JSON.stringify({ ip: ip.trim(), reason, hours }),
      });
      setBlockIpInput('');
      await loadData(true);
      notify('IP blocked', `${ip} added to firewall blocklist.`, 'success');
    } catch (err: any) {
      notify('Block failed', err?.message || 'Could not block IP.', 'warning');
    }
  };

  const handleUnblockIp = async (ip: string) => {
    try {
      await devApiRequest(`/api/dev/blocked-ips/${encodeURIComponent(ip)}`, { method: 'DELETE' });
      await loadData(true);
      notify('IP unblocked', `${ip} removed from blocklist.`, 'info');
    } catch (err: any) {
      notify('Failed', err?.message || 'Could not unblock IP.', 'warning');
    }
  };

  const handleResolveEvent = async (id: string) => {
    await devApiRequest(`/api/dev/events/${id}/resolve`, { method: 'PATCH' });
    await loadData(true);
  };

  const handleClearResolvedEvents = async () => {
    const res = await devApiRequest<{ removed: number }>('/api/dev/events/clear-resolved', { method: 'POST' });
    await loadData(true);
    notify('Events cleaned', `Cleared ${res.removed || 0} resolved security alerts.`, 'info');
  };

  const handleToggleConfig = async (key: 'maintenanceMode' | 'registrationLocked' | 'strictRateLimit', next: boolean) => {
    try {
      await devApiRequest('/api/dev/security-config', {
        method: 'PUT',
        body: JSON.stringify({ [key]: next }),
      });
      await loadData(true);
      notify('Security updated', 'Protection rule saved live.', 'success');
    } catch (err: any) {
      notify('Update failed', err?.message || 'Could not save config.', 'warning');
    }
  };

  const exportThreatsCsv = () => {
    const evs = data?.security?.events || [];
    const rows = [
      ['Severity', 'Type', 'IP', 'Country', 'Path', 'Actor', 'Details', 'Resolved', 'Time'],
      ...evs.map((e: any) => [
        e.severity,
        e.type,
        e.ip,
        e.country,
        e.path,
        e.actorEmail || '',
        String(e.details || '').replace(/"/g, '""'),
        e.resolved ? 'Yes' : 'No',
        e.createdAt,
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pak-tajarat-security-events-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const navItems: Array<{ id: DevTab; label: string; icon: any; count?: number }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'guardian', label: 'AI Guardian', icon: Sparkles, count: guardianPendingCount },
    { id: 'traffic', label: 'Traffic Analytics', icon: Globe },
    {
      id: 'threats',
      label: 'Threat Monitor',
      icon: ShieldAlert,
      count: data?.summary?.unresolvedThreats || 0,
    },
    {
      id: 'errors',
      label: 'Bug & Error Log',
      icon: Bug,
      count: data?.summary?.unresolvedErrors || 0,
    },
    { id: 'access', label: 'Admins & Access', icon: Users },
    { id: 'products', label: 'Product Control', icon: Package },
    { id: 'security', label: 'Protection Rules', icon: Lock },
  ];

  const filteredEvents = useMemo(() => {
    const list = data?.security?.events || [];
    const q = threatSearch.trim().toLowerCase();
    return list.filter((e: any) => {
      if (severityFilter !== 'all' && e.severity !== severityFilter) return false;
      if (q && !`${e.ip} ${e.type} ${e.path} ${e.details} ${e.actorEmail || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data, severityFilter, threatSearch]);

  const filteredHits = useMemo(() => {
    const list = data?.traffic?.recentHits || [];
    const q = trafficSearch.trim().toLowerCase();
    return list.filter(
      (h: any) => !q || `${h.path} ${h.source} ${h.country} ${h.city} ${h.ip} ${h.device}`.toLowerCase().includes(q)
    );
  }, [data, trafficSearch]);

  const severityTextClass = (sev: string) =>
    sev === 'critical'
      ? 'text-red-400'
      : sev === 'high'
      ? 'text-amber-400'
      : sev === 'medium'
      ? 'text-sky-400'
      : 'text-slate-400';

  const summary = data?.summary || {};
  const errSummary = data?.errors?.summary || { total: 0, unresolved: 0, critical: 0, frontend: 0, backend: 0, api: 0 };

  const SidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 border-b border-slate-800/90 flex items-center justify-between shrink-0">
        <Logo
          logoType={siteSettings.logoType}
          logoImageUrl={siteSettings.logoImageUrl}
          storeName={siteSettings.storeName}
          darkText
          size="sm"
        />
        <span className="text-[11px] font-mono text-slate-400 tabular-nums">/21360</span>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`relative w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                isActive ? 'text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="devNavActive"
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0 rounded-lg bg-[#0F9D58]/20 border border-[#0F9D58]/40"
                />
              )}
              <span className="relative z-10 flex items-center gap-2.5">
                <item.icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-400' : ''}`} />
                <span>{item.label}</span>
              </span>
              {typeof item.count === 'number' && item.count > 0 && (
                <span className="relative z-10 text-[11px] font-mono tabular-nums text-amber-400">
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800/90 space-y-3 text-xs shrink-0">
        <div className="min-w-0">
          <div className="font-semibold text-white truncate">{data?.developer?.email || 'Developer'}</div>
          <div className="text-slate-400 text-[11px]">Master Engineering Access</div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setCurrentView('home', '/')}
            className="flex-1 py-2 px-2.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-200 inline-flex items-center justify-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Storefront</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="p-2 rounded-lg bg-slate-900 border border-slate-800 hover:border-red-700 text-red-400"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#080C14] text-slate-100 flex">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-64 bg-[#0B101C] border-r border-slate-800/90 shrink-0 sticky top-0 h-screen">
          {SidebarContent}
        </aside>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 lg:hidden flex"
            >
              <div className="fixed inset-0 bg-black/70" onClick={() => setMobileMenuOpen(false)} />
              <motion.aside
                initial={{ x: -260 }}
                animate={{ x: 0 }}
                exit={{ x: -260 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                className="relative w-64 max-w-[82vw] bg-[#0B101C] border-r border-slate-800 h-full z-10"
              >
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="absolute top-4 right-3 p-1.5 text-slate-400 hover:text-white"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
                {SidebarContent}
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Workspace */}
        <main className="flex-1 min-w-0 flex flex-col">
          {/* Top Bar */}
          <header className="h-16 bg-[#0B101C] border-b border-slate-800/90 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-slate-800 text-slate-300"
                aria-label="Open menu"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="text-slate-500 hidden sm:inline">Developer</span>
                <span className="text-slate-600 hidden sm:inline">/</span>
                <h1 className="font-display font-bold text-white truncate">
                  {navItems.find((n) => n.id === activeTab)?.label}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden sm:flex items-center gap-0.5 p-0.5 bg-[#080C14] border border-slate-800 rounded-lg">
                {(['24h', '7d', '30d', 'all'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRange(r)}
                    className={`px-2.5 py-1 text-[11px] font-mono uppercase rounded-md transition-colors whitespace-nowrap ${
                      range === r ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => loadData(true)}
                className="px-3 py-1.5 rounded-lg border border-slate-800 bg-[#0E1525] hover:border-slate-600 text-xs text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            </div>
          </header>

          {/* Content Viewport */}
          <div className="p-4 sm:p-6 lg:p-8 flex-1">
            {loading || !data ? (
              <div className="py-20 text-center text-sm text-slate-400">
                Loading security & diagnostics console...
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-6 max-w-[1400px]"
                >
                  {/* OVERVIEW */}
                  {activeTab === 'overview' && (
                    <>
                      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                        <div className="bg-[#0E1525] border border-slate-800 rounded-xl p-4">
                          <div className="text-xs text-slate-400">Recorded Visits</div>
                          <div className="font-mono text-2xl font-bold text-white tabular-nums mt-1.5">
                            {summary.totalVisits || 0}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                            {summary.uniqueVisitors || 0} unique IPs
                          </div>
                        </div>

                        <div className="bg-[#0E1525] border border-slate-800 rounded-xl p-4">
                          <div className="text-xs text-slate-400">Open Threats</div>
                          <div
                            className={`font-mono text-2xl font-bold tabular-nums mt-1.5 ${
                              (summary.unresolvedThreats || 0) > 0 ? 'text-amber-400' : 'text-emerald-400'
                            }`}
                          >
                            {summary.unresolvedThreats || 0}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                            {summary.failedLogins24h || 0} failed logins (24h)
                          </div>
                        </div>

                        <div className="bg-[#0E1525] border border-slate-800 rounded-xl p-4">
                          <div className="text-xs text-slate-400">Bugs & Errors</div>
                          <div
                            className={`font-mono text-2xl font-bold tabular-nums mt-1.5 ${
                              errSummary.unresolved > 0 ? 'text-red-400' : 'text-emerald-400'
                            }`}
                          >
                            {errSummary.unresolved}
                          </div>
                          <button
                            type="button"
                            onClick={() => setActiveTab('errors')}
                            className="text-[11px] text-emerald-400 hover:underline mt-1"
                          >
                            Inspect logs →
                          </button>
                        </div>

                        <div className="bg-[#0E1525] border border-slate-800 rounded-xl p-4">
                          <div className="text-xs text-slate-400">Blocked IPs</div>
                          <div className="font-mono text-2xl font-bold text-white tabular-nums mt-1.5">
                            {summary.blockedIpCount || 0}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-1">Firewall active</div>
                        </div>

                        <div className="col-span-2 lg:col-span-1 bg-[#0E1525] border border-slate-800 rounded-xl p-4">
                          <div className="text-xs text-slate-400">Store Health</div>
                          <div className="font-mono text-2xl font-bold text-white tabular-nums mt-1.5">
                            {summary.totalProducts || 0}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                            {summary.adminCount || 0} staff · {summary.totalOrders || 0} orders
                          </div>
                        </div>
                      </div>

                      {/* Charts Row */}
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                        <div className="lg:col-span-8 bg-[#0E1525] border border-slate-800 rounded-xl p-5">
                          <div className="flex items-center justify-between mb-4">
                            <div>
                              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                                <Activity className="w-4 h-4 text-emerald-400" />
                                <span>Traffic vs Threat Activity</span>
                              </h2>
                              <p className="text-[11px] text-slate-400 mt-0.5">
                                Live server requests and flagged security events
                              </p>
                            </div>
                          </div>
                          <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart data={data.traffic?.timeline || []}>
                                <defs>
                                  <linearGradient id="devVisitsGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#0F9D58" stopOpacity={0.35} />
                                    <stop offset="95%" stopColor="#0F9D58" stopOpacity={0} />
                                  </linearGradient>
                                  <linearGradient id="devThreatsGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#EF4444" stopOpacity={0.35} />
                                    <stop offset="95%" stopColor="#EF4444" stopOpacity={0} />
                                  </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                                <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                                <Tooltip
                                  contentStyle={{
                                    backgroundColor: '#0B101C',
                                    borderColor: '#334155',
                                    borderRadius: '10px',
                                    fontSize: '12px',
                                  }}
                                />
                                <Area type="monotone" dataKey="visits" name="Visits" stroke="#0F9D58" fill="url(#devVisitsGrad)" strokeWidth={2} />
                                <Area type="monotone" dataKey="threats" name="Threats" stroke="#EF4444" fill="url(#devThreatsGrad)" strokeWidth={2} />
                              </AreaChart>
                            </ResponsiveContainer>
                          </div>
                        </div>

                        <div className="lg:col-span-4 bg-[#0E1525] border border-slate-800 rounded-xl p-5 flex flex-col">
                          <h2 className="text-sm font-bold text-white mb-1">Top Traffic Sources</h2>
                          <p className="text-[11px] text-slate-400 mb-4">Where visitors arrive from</p>
                          <div className="space-y-3 flex-1">
                            {(data.traffic?.sources || []).slice(0, 6).map((src: any, idx: number) => {
                              const pct = summary.totalVisits ? Math.round((src.value / summary.totalVisits) * 100) : 0;
                              return (
                                <div key={src.name} className="space-y-1">
                                  <div className="flex justify-between text-xs">
                                    <span className="text-slate-200">{src.name}</span>
                                    <span className="font-mono text-slate-400 tabular-nums">
                                      {src.value} · {pct}%
                                    </span>
                                  </div>
                                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                                    <div
                                      className="h-full rounded-full"
                                      style={{ width: `${Math.max(4, pct)}%`, backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                                    />
                                  </div>
                                </div>
                              );
                            })}
                            {(data.traffic?.sources || []).length === 0 && (
                              <div className="text-xs text-slate-500 py-8 text-center">No traffic logged yet.</div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Recent Security + Recent Bugs */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                        <div className="bg-[#0E1525] border border-slate-800 rounded-xl p-5">
                          <div className="flex items-center justify-between mb-4">
                            <h3 className="text-sm font-bold text-white">Recent Security Events</h3>
                            <button type="button" onClick={() => setActiveTab('threats')} className="text-xs text-emerald-400 hover:underline">
                              View all
                            </button>
                          </div>
                          {(data.security?.events || []).length === 0 ? (
                            <div className="text-xs text-slate-500 py-6 text-center">
                              No suspicious activity detected yet.
                            </div>
                          ) : (
                            <div className="divide-y divide-slate-800/70 text-xs">
                              {(data.security?.events || []).slice(0, 5).map((ev: any) => (
                                <div key={ev.id} className="py-2.5 flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <div className="font-medium text-slate-200 truncate">{ev.details || ev.type}</div>
                                    <div className="text-[11px] font-mono text-slate-400 mt-0.5 tabular-nums">
                                      <span className={severityTextClass(ev.severity)}>{ev.severity}</span> · {ev.ip} · {ev.country}
                                    </div>
                                  </div>
                                  <span className="text-[11px] font-mono text-slate-500 shrink-0 tabular-nums">
                                    {new Date(ev.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="bg-[#0E1525] border border-slate-800 rounded-xl p-5">
                          <div className="flex items-center justify-between mb-4">
                            <h3 className="text-sm font-bold text-white">Recent Website Errors</h3>
                            <button type="button" onClick={() => setActiveTab('errors')} className="text-xs text-emerald-400 hover:underline">
                              Open tracker
                            </button>
                          </div>
                          {(data.errors?.logs || []).filter((e: any) => !e.resolved).length === 0 ? (
                            <div className="text-xs text-emerald-400 py-6 flex items-center justify-center gap-2">
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Zero unresolved bugs or crashes reported</span>
                            </div>
                          ) : (
                            <div className="divide-y divide-slate-800/70 text-xs">
                              {(data.errors?.logs || [])
                                .filter((e: any) => !e.resolved)
                                .slice(0, 5)
                                .map((errItem: any) => (
                                  <div key={errItem.id} className="py-2.5 flex items-start justify-between gap-3">
                                    <div className="min-w-0">
                                      <div className="font-medium text-slate-200 truncate">{errItem.message}</div>
                                      <div className="text-[11px] font-mono text-slate-400 mt-0.5 tabular-nums">
                                        {errItem.source} · {errItem.route || '/'} · ×{errItem.occurrences || 1}
                                      </div>
                                    </div>
                                    <span className={`text-[11px] font-mono shrink-0 ${severityTextClass(errItem.severity)}`}>
                                      {errItem.severity}
                                    </span>
                                  </div>
                                ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </>
                  )}

                  {/* AK AI GUARDIAN */}
                  {activeTab === 'guardian' && (
                    <DevGuardianTab
                      errorLogs={data.errors?.logs || []}
                      onRefreshParent={() => loadData(true)}
                      notify={notify}
                      onPendingCountChange={setGuardianPendingCount}
                    />
                  )}

                  {/* TRAFFIC ANALYTICS */}
                  {activeTab === 'traffic' && (
                    <>
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                        <div className="lg:col-span-6 bg-[#0E1525] border border-slate-800 rounded-xl p-5">
                          <h2 className="text-sm font-bold text-white mb-4">Traffic Sources</h2>
                          <div className="h-60">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={data.traffic?.sources || []}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                                <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                                <Tooltip contentStyle={{ backgroundColor: '#0B101C', borderColor: '#334155', borderRadius: '10px', fontSize: '12px' }} />
                                <Bar dataKey="value" name="Visits" fill="#0F9D58" radius={[6, 6, 0, 0]} />
                              </BarChart>
                            </ResponsiveContainer>
                          </div>
                        </div>

                        <div className="lg:col-span-3 bg-[#0E1525] border border-slate-800 rounded-xl p-5">
                          <h2 className="text-sm font-bold text-white mb-4">Devices</h2>
                          <div className="h-44">
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart>
                                <Pie data={data.traffic?.devices || []} dataKey="value" nameKey="name" innerRadius={42} outerRadius={68} paddingAngle={3}>
                                  {(data.traffic?.devices || []).map((_: any, i: number) => (
                                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                                  ))}
                                </Pie>
                                <Tooltip contentStyle={{ backgroundColor: '#0B101C', borderColor: '#334155', borderRadius: '10px', fontSize: '12px' }} />
                              </PieChart>
                            </ResponsiveContainer>
                          </div>
                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-400 mt-2">
                            {(data.traffic?.devices || []).map((d: any, i: number) => (
                              <span key={d.name} className="inline-flex items-center gap-1 tabular-nums">
                                <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                                {d.name}: {d.value}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="lg:col-span-3 bg-[#0E1525] border border-slate-800 rounded-xl p-5">
                          <h2 className="text-sm font-bold text-white mb-4">Regions / Countries</h2>
                          <div className="space-y-2.5 text-xs">
                            {(data.traffic?.countries || []).map((c: any) => (
                              <div key={c.name} className="flex items-center justify-between">
                                <span className="font-mono text-slate-200">{c.name}</span>
                                <span className="font-mono text-emerald-400 tabular-nums">{c.value}</span>
                              </div>
                            ))}
                            {(data.traffic?.countries || []).length === 0 && (
                              <div className="text-slate-500 text-xs py-6 text-center">No region data yet.</div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Top Routes */}
                      <div className="bg-[#0E1525] border border-slate-800 rounded-xl p-5">
                        <h3 className="text-sm font-bold text-white mb-3">Most Visited Routes</h3>
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs text-left">
                            <thead className="border-b border-slate-800 text-slate-400">
                              <tr>
                                <th className="pb-2.5 font-medium">Route</th>
                                <th className="pb-2.5 font-medium text-right">Visits</th>
                                <th className="pb-2.5 font-medium text-right">Avg Response</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/70">
                              {(data.traffic?.topRoutes || []).map((r: any) => (
                                <tr key={r.path}>
                                  <td className="py-2 font-mono text-slate-200">{r.path}</td>
                                  <td className="py-2 text-right font-mono tabular-nums text-white">{r.visits}</td>
                                  <td className="py-2 text-right font-mono tabular-nums text-slate-400">{r.avgMs} ms</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Live Hits Table */}
                      <div className="bg-[#0E1525] border border-slate-800 rounded-xl overflow-hidden">
                        <div className="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <h3 className="text-sm font-bold text-white">Recent Visitor Hits</h3>
                          <div className="relative w-full sm:w-64">
                            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={trafficSearch}
                              onChange={(e) => setTrafficSearch(e.target.value)}
                              placeholder="Filter IP, source, path..."
                              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#090E1A] border border-slate-800 text-xs text-white"
                            />
                          </div>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs text-left">
                            <thead className="border-b border-slate-800 text-slate-400">
                              <tr>
                                <th className="px-4 py-2.5 font-medium">Path</th>
                                <th className="px-4 py-2.5 font-medium">Source</th>
                                <th className="px-4 py-2.5 font-medium">Region</th>
                                <th className="px-4 py-2.5 font-medium">Device</th>
                                <th className="px-4 py-2.5 font-medium">IP</th>
                                <th className="px-4 py-2.5 font-medium text-right">Time</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/70">
                              {filteredHits.slice(0, 35).map((h: any) => (
                                <tr key={h.id} className="hover:bg-slate-800/20">
                                  <td className="px-4 py-2 font-mono text-slate-200 truncate max-w-[220px]">{h.path}</td>
                                  <td className="px-4 py-2 text-slate-300">{h.source}</td>
                                  <td className="px-4 py-2 font-mono text-slate-400">
                                    {h.country}
                                    {h.city ? ` · ${h.city}` : ''}
                                  </td>
                                  <td className="px-4 py-2 text-slate-400">
                                    {h.device} · {h.browser}
                                  </td>
                                  <td className="px-4 py-2 font-mono text-slate-400">{h.ip}</td>
                                  <td className="px-4 py-2 text-right font-mono text-slate-500 tabular-nums">
                                    {new Date(h.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </>
                  )}

                  {/* THREAT MONITOR */}
                  {activeTab === 'threats' && (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                      <div className="lg:col-span-8 space-y-4">
                        <div className="bg-[#0E1525] border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={severityFilter}
                              onChange={(e) => setSeverityFilter(e.target.value)}
                              className="px-3 py-1.5 rounded-lg bg-[#090E1A] border border-slate-800 text-xs text-slate-200"
                            >
                              <option value="all">All Severities</option>
                              <option value="critical">Critical</option>
                              <option value="high">High</option>
                              <option value="medium">Medium</option>
                              <option value="low">Low</option>
                            </select>
                            <input
                              type="text"
                              value={threatSearch}
                              onChange={(e) => setThreatSearch(e.target.value)}
                              placeholder="Search IP, attack type, email..."
                              className="px-3 py-1.5 rounded-lg bg-[#090E1A] border border-slate-800 text-xs text-white w-52"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={handleClearResolvedEvents}
                              className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Clear Resolved</span>
                            </button>
                            <button
                              type="button"
                              onClick={exportThreatsCsv}
                              className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white inline-flex items-center gap-1"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>CSV</span>
                            </button>
                          </div>
                        </div>

                        <div className="bg-[#0E1525] border border-slate-800 rounded-xl divide-y divide-slate-800/70 overflow-hidden">
                          {filteredEvents.length === 0 ? (
                            <div className="py-12 text-center text-xs text-slate-500">
                              No security alerts match your filter.
                            </div>
                          ) : (
                            filteredEvents.map((ev: any) => (
                              <div key={ev.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-white">{ev.details || ev.type}</div>
                                  <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-mono text-slate-400 mt-1 tabular-nums">
                                    <span className={severityTextClass(ev.severity)}>{ev.severity}</span>
                                    <span>·</span>
                                    <span>{ev.type}</span>
                                    <span>·</span>
                                    <span>{ev.ip}</span>
                                    <span>·</span>
                                    <span>{ev.country}</span>
                                    {ev.actorEmail && (
                                      <>
                                        <span>·</span>
                                        <span>{ev.actorEmail}</span>
                                      </>
                                    )}
                                    <span>·</span>
                                    <span>{new Date(ev.createdAt).toLocaleString()}</span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {ev.ip && ev.ip !== 'unknown' && (
                                    <button
                                      type="button"
                                      onClick={() => handleBlockIp(ev.ip, `Auto-flagged: ${ev.type}`, 24)}
                                      className="px-2.5 py-1.5 rounded-md border border-red-900/60 bg-red-950/30 text-red-300 text-[11px] hover:bg-red-950/60 inline-flex items-center gap-1"
                                    >
                                      <Ban className="w-3 h-3" />
                                      <span>Block IP</span>
                                    </button>
                                  )}
                                  {!ev.resolved && (
                                    <button
                                      type="button"
                                      onClick={() => handleResolveEvent(ev.id)}
                                      className="px-2.5 py-1.5 rounded-md border border-slate-700 text-[11px] text-slate-300 hover:text-white"
                                    >
                                      Resolve
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      {/* Manual IP Blocklist */}
                      <div className="lg:col-span-4 space-y-4">
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (!blockIpInput.trim()) return;
                            handleBlockIp(blockIpInput, blockReason, blockHours === '0' ? null : Number(blockHours));
                          }}
                          className="bg-[#0E1525] border border-slate-800 rounded-xl p-5 space-y-3 text-xs"
                        >
                          <h3 className="text-sm font-bold text-white flex items-center gap-2">
                            <Ban className="w-4 h-4 text-red-400" />
                            <span>Block an IP Address</span>
                          </h3>
                          <input
                            type="text"
                            required
                            value={blockIpInput}
                            onChange={(e) => setBlockIpInput(e.target.value)}
                            placeholder="e.g. 185.220.101.4"
                            className="w-full px-3 py-2 rounded-lg bg-[#090E1A] border border-slate-700 text-white font-mono"
                          />
                          <input
                            type="text"
                            value={blockReason}
                            onChange={(e) => setBlockReason(e.target.value)}
                            placeholder="Reason"
                            className="w-full px-3 py-2 rounded-lg bg-[#090E1A] border border-slate-700 text-white"
                          />
                          <select
                            value={blockHours}
                            onChange={(e) => setBlockHours(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-[#090E1A] border border-slate-700 text-white"
                          >
                            <option value="1">1 Hour</option>
                            <option value="24">24 Hours</option>
                            <option value="168">7 Days</option>
                            <option value="0">Permanent</option>
                          </select>
                          <button
                            type="submit"
                            className="w-full py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold"
                          >
                            Add to Blocklist
                          </button>
                        </form>

                        <div className="bg-[#0E1525] border border-slate-800 rounded-xl p-5 space-y-3 text-xs">
                          <h3 className="text-sm font-bold text-white">Active Blocklist</h3>
                          {(data.security?.blockedIps || []).length === 0 ? (
                            <p className="text-slate-500">No IPs are currently blocked.</p>
                          ) : (
                            <div className="divide-y divide-slate-800/70">
                              {(data.security?.blockedIps || []).map((b: any) => (
                                <div key={b.ip} className="py-2.5 flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="font-mono text-white">{b.ip}</div>
                                    <div className="text-[11px] text-slate-400 truncate">{b.reason}</div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => handleUnblockIp(b.ip)}
                                    className="px-2.5 py-1 rounded border border-slate-700 text-[11px] text-emerald-400 hover:border-emerald-500 shrink-0"
                                  >
                                    Unblock
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* BUG & ERROR LOG */}
                  {activeTab === 'errors' && (
                    <DevErrorsTab
                      errors={data.errors?.logs || []}
                      summary={errSummary}
                      onRefresh={() => loadData(true)}
                      notify={notify}
                      onAnalyzeWithGuardian={() => setActiveTab('guardian')}
                    />
                  )}

                  {/* ADMINS & RBAC ACCESS */}
                  {activeTab === 'access' && (
                    <DevAccessTab
                      users={data.users || []}
                      availablePermissions={data.availablePermissions || []}
                      onRefresh={() => loadData(true)}
                      notify={notify}
                    />
                  )}

                  {/* DIRECT PRODUCT CONTROL */}
                  {activeTab === 'products' && (
                    <DevProductsTab
                      products={data.products || []}
                      categories={data.categories || []}
                      onRefresh={async () => {
                        await loadData(true);
                        await refreshStorefront();
                      }}
                      notify={notify}
                    />
                  )}

                  {/* PROTECTION RULES & DEV SETTINGS */}
                  {activeTab === 'security' && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                      <div className="bg-[#0E1525] border border-slate-800 rounded-xl p-5 space-y-4">
                        <h2 className="text-sm font-bold text-white flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-emerald-400" />
                          <span>Live Security & Storefront Guards</span>
                        </h2>

                        {[
                          {
                            key: 'strictRateLimit' as const,
                            label: 'Strict Auth Rate Limiting',
                            desc: 'Automatically lock repeated failed login attempts and log them in Threat Monitor.',
                            val: Boolean(data.config?.strictRateLimit),
                          },
                          {
                            key: 'registrationLocked' as const,
                            label: 'Lock New Customer Signups',
                            desc: 'Temporarily pause new account registrations during spam or bot waves.',
                            val: Boolean(data.config?.registrationLocked),
                          },
                          {
                            key: 'maintenanceMode' as const,
                            label: 'Checkout Maintenance Mode',
                            desc: 'Temporarily pause new COD orders while deploying updates or fixing bugs.',
                            val: Boolean(data.config?.maintenanceMode),
                          },
                        ].map((item) => (
                          <div
                            key={item.key}
                            className="flex items-start justify-between gap-4 py-3 border-t border-slate-800/80 first:border-t-0"
                          >
                            <div>
                              <div className="text-xs font-semibold text-white">{item.label}</div>
                              <div className="text-[11px] text-slate-400 mt-0.5">{item.desc}</div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleConfig(item.key, !item.val)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                                item.val
                                  ? 'bg-[#0F9D58] border-[#0F9D58] text-white'
                                  : 'bg-[#090E1A] border-slate-700 text-slate-400 hover:text-white'
                              }`}
                            >
                              {item.val ? 'Enabled' : 'Disabled'}
                            </button>
                          </div>
                        ))}
                      </div>

                      <div className="space-y-5">
                        <div className="bg-[#0E1525] border border-slate-800 rounded-xl p-5 space-y-2.5 text-xs">
                          <h3 className="text-sm font-bold text-white">Infrastructure & Secret Status</h3>
                          <div className="flex justify-between py-1.5 border-b border-slate-800/70">
                            <span className="text-slate-400">Database</span>
                            <span className="font-mono text-white">{data.config?.db?.provider}</span>
                          </div>
                          <div className="flex justify-between py-1.5 border-b border-slate-800/70">
                            <span className="text-slate-400">Media Storage</span>
                            <span className="font-mono text-white">{data.config?.storage?.provider}</span>
                          </div>
                          <div className="flex justify-between py-1.5 border-b border-slate-800/70">
                            <span className="text-slate-400">Developer Auth Source</span>
                            <span className="font-mono text-emerald-400">
                              {data.config?.panelManaged
                                ? 'Panel Managed (DB)'
                                : data.config?.envConfigured
                                ? 'Environment Bootstrap'
                                : 'Claimed scrypt hash'}
                            </span>
                          </div>
                          <div className="flex justify-between py-1.5">
                            <span className="text-slate-400">Admin Env Credentials</span>
                            <span className="font-mono text-slate-200">
                              {data.config?.adminEnvPasswordConfigured ? 'Configured' : 'Not set'}
                            </span>
                          </div>
                        </div>

                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!newDevEmail.trim() && !newDevPass) {
                              notify('Nothing to update', 'Enter a new email or new password.', 'warning');
                              return;
                            }
                            try {
                              const res = await devApiRequest<{ token?: string; developer?: { email: string } }>(
                                '/api/dev/change-credentials',
                                {
                                  method: 'POST',
                                  body: JSON.stringify({
                                    currentPassword: currDevPass,
                                    ...(newDevEmail.trim() ? { newEmail: newDevEmail.trim() } : {}),
                                    ...(newDevPass ? { newPassword: newDevPass } : {}),
                                  }),
                                }
                              );
                              if (res.token) setInMemoryDevToken(res.token);
                              setNewDevEmail('');
                              setCurrDevPass('');
                              setNewDevPass('');
                              await loadData(true);
                              notify(
                                'Credentials updated',
                                `Developer account saved (${res.developer?.email || 'updated'}).`,
                                'success'
                              );
                            } catch (err: any) {
                              notify('Update failed', err?.message || 'Could not update credentials.', 'warning');
                            }
                          }}
                          className="bg-[#0E1525] border border-slate-800 rounded-xl p-5 space-y-3 text-xs"
                        >
                          <h3 className="text-sm font-bold text-white flex items-center gap-2">
                            <KeyRound className="w-4 h-4 text-emerald-400" />
                            <span>Developer Email & Password</span>
                          </h3>
                          <p className="text-slate-400 text-[11px] leading-relaxed">
                            Current email: <span className="font-mono text-white">{data?.developer?.email}</span>.
                            Enter your current password to update email, password, or both permanently.
                          </p>
                          <input
                            type="email"
                            value={newDevEmail}
                            onChange={(e) => setNewDevEmail(e.target.value)}
                            placeholder="New developer email (optional)"
                            className="w-full px-3 py-2 rounded-lg bg-[#090E1A] border border-slate-700 text-white font-mono"
                          />
                          <input
                            type="password"
                            minLength={8}
                            value={newDevPass}
                            onChange={(e) => setNewDevPass(e.target.value)}
                            placeholder="New password (optional, min 8 chars)"
                            className="w-full px-3 py-2 rounded-lg bg-[#090E1A] border border-slate-700 text-white"
                          />
                          <input
                            type="password"
                            required
                            value={currDevPass}
                            onChange={(e) => setCurrDevPass(e.target.value)}
                            placeholder="Current password (required to confirm)"
                            className="w-full px-3 py-2 rounded-lg bg-[#090E1A] border border-slate-700 text-white"
                          />
                          <button
                            type="submit"
                            className="px-4 py-2 rounded-lg bg-[#0F9D58] hover:bg-[#0c8549] text-white font-semibold"
                          >
                            Update Developer Account
                          </button>
                        </form>
                      </div>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            )}
          </div>
        </main>

        {/* Inline Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#0E1525] border border-slate-700 rounded-xl px-4 py-3 shadow-2xl text-xs"
            >
              <div
                className={`font-semibold ${
                  toast.type === 'warning'
                    ? 'text-amber-400'
                    : toast.type === 'info'
                    ? 'text-sky-400'
                    : 'text-emerald-400'
                }`}
              >
                {toast.title}
              </div>
              <div className="text-slate-300 mt-0.5">{toast.msg}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
};
