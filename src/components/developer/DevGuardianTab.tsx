import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Activity,
  AlertTriangle,
  Bell,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Gauge,
  GitBranch,
  History,
  Layers,
  Lock,
  PauseCircle,
  PlayCircle,
  PlugZap,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  ThumbsDown,
  ThumbsUp,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { devApiRequest } from '../../services/api';

type GuardianSubTab =
  | 'overview'
  | 'repairs'
  | 'apis'
  | 'deploys'
  | 'perf'
  | 'projects'
  | 'audit';

interface DevGuardianTabProps {
  errorLogs: any[];
  onRefreshParent?: () => Promise<void>;
  notify: (title: string, msg: string, type?: 'info' | 'success' | 'warning') => void;
  onPendingCountChange?: (count: number) => void;
}

const INTEGRATION_LABELS: Record<string, { label: string; color: string }> = {
  connected: { label: 'Connected', color: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' },
  missing_api: { label: 'Missing API', color: 'text-amber-300 border-amber-500/30 bg-amber-500/10' },
  disconnected: { label: 'Disconnected', color: 'text-orange-300 border-orange-500/30 bg-orange-500/10' },
  invalid_credentials: { label: 'Invalid Credentials', color: 'text-red-400 border-red-500/30 bg-red-500/10' },
  quota_exceeded: { label: 'Quota Exceeded', color: 'text-red-300 border-red-500/30 bg-red-500/10' },
  permission_required: { label: 'Permission Required', color: 'text-amber-300 border-amber-500/30 bg-amber-500/10' },
  config_required: { label: 'Config Required', color: 'text-sky-300 border-sky-500/30 bg-sky-500/10' },
  service_unavailable: { label: 'Service Unavailable', color: 'text-red-400 border-red-500/30 bg-red-500/10' },
};

const REPAIR_STATUS_STYLE: Record<string, string> = {
  queued: 'text-sky-300 border-sky-500/30 bg-sky-500/10',
  analyzing: 'text-cyan-300 border-cyan-500/30 bg-cyan-500/10',
  testing: 'text-cyan-300 border-cyan-500/30 bg-cyan-500/10',
  patch_ready: 'text-sky-300 border-sky-500/30 bg-sky-500/10',
  awaiting_approval: 'text-amber-300 border-amber-500/30 bg-amber-500/10',
  approved: 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10',
  pr_created: 'text-cyan-300 border-cyan-500/30 bg-cyan-500/10',
  deployed: 'text-emerald-300 border-emerald-500/30 bg-emerald-500/10',
  verified: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10',
  failed: 'text-red-400 border-red-500/30 bg-red-500/10',
  rolled_back: 'text-orange-300 border-orange-500/30 bg-orange-500/10',
  rejected: 'text-slate-400 border-slate-700 bg-slate-800/50',
};

export const DevGuardianTab: React.FC<DevGuardianTabProps> = ({
  errorLogs,
  notify,
  onPendingCountChange,
}) => {
  const [subTab, setSubTab] = useState<GuardianSubTab>('overview');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [snapshot, setSnapshot] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [checkingGemini, setCheckingGemini] = useState(false);
  const [repairFilter, setRepairFilter] = useState<'all' | 'pending' | 'failed' | 'verified'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [sseConnected, setSseConnected] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [projectForm, setProjectForm] = useState({
    name: '',
    type: 'ecommerce' as 'ecommerce' | 'school' | 'business' | 'saas' | 'custom',
    domain: '',
    mode: 'approval' as 'monitor' | 'safe_auto' | 'approval',
    model: 'gemini-helium' as 'gemini-helium' | 'gemini-3.5-flash-lite',
    perfBudgetMs: 500,
    githubRepo: '',
    vercelProjectId: '',
  });
  const mountedRef = useRef(true);

  const loadSnapshot = useCallback(
    async (quiet = false) => {
      if (quiet) setRefreshing(true);
      try {
        const qs = selectedProjectId ? `?projectId=${encodeURIComponent(selectedProjectId)}` : '';
        const res = await devApiRequest(`/api/dev/guardian/overview${qs}`);
        if (!mountedRef.current) return;
        setSnapshot(res);
        if (!selectedProjectId && res?.activeProject?.projectId) {
          setSelectedProjectId(res.activeProject.projectId);
        }
        onPendingCountChange?.(
          (res?.pendingApprovals?.length || 0) + (res?.unreadNotifications || 0)
        );
      } catch (err: any) {
        if (!quiet) {
          notify('Guardian Load Error', err?.message || 'Could not load AI Guardian state.', 'warning');
        }
      } finally {
        if (mountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [selectedProjectId, notify, onPendingCountChange]
  );

  useEffect(() => {
    mountedRef.current = true;
    void loadSnapshot();
    return () => {
      mountedRef.current = false;
    };
  }, [loadSnapshot]);

  // Real-time SSE updates with safe fallback polling when iframe blocks cookie EventSource
  useEffect(() => {
    let es: EventSource | null = null;
    try {
      es = new EventSource('/api/dev/guardian/stream', { withCredentials: true });
      es.addEventListener('connected', () => {
        if (mountedRef.current) setSseConnected(true);
      });
      es.addEventListener('notification', (ev: any) => {
        try {
          const data = JSON.parse(ev.data);
          notify(data.title || 'AK AI Guardian', data.message || 'New event received.', data.severity === 'error' || data.severity === 'critical' ? 'warning' : 'info');
        } catch {
          // ignore
        }
        void loadSnapshot(true);
      });
      es.addEventListener('repair_update', () => {
        void loadSnapshot(true);
      });
      es.addEventListener('kill_switch', () => {
        void loadSnapshot(true);
      });
      es.onerror = () => {
        if (mountedRef.current) setSseConnected(false);
      };
    } catch {
      setSseConnected(false);
    }

    const poll = setInterval(() => {
      void loadSnapshot(true);
    }, 20_000);

    return () => {
      if (es) es.close();
      clearInterval(poll);
    };
  }, [loadSnapshot, notify]);

  const activeProject = snapshot?.activeProject;
  const worker = snapshot?.worker || {};
  const gemini = snapshot?.gemini || {};
  const integrations: any[] = snapshot?.integrations || [];
  const deployments: any[] = snapshot?.deployments || [];
  const repairs: any[] = snapshot?.repairs || [];
  const pendingApprovals: any[] = snapshot?.pendingApprovals || [];
  const perfSamples: any[] = snapshot?.perf?.samples || [];
  const perfSummary = snapshot?.perf?.summary || {};
  const notifications: any[] = snapshot?.notifications || [];
  const audits: any[] = snapshot?.audits || [];
  const usage = snapshot?.usage || { logs: [], totalCalls: 0, totalTokens: 0, estimatedCostUsd: 0 };

  const missingApis = integrations.filter((i) => i.id === 'gemini' && i.state !== 'connected');

  const handleVerifyGemini = async () => {
    setCheckingGemini(true);
    try {
      const res = await devApiRequest('/api/dev/guardian/health-check/gemini', {
        method: 'POST',
        body: JSON.stringify({ projectId: activeProject?.projectId }),
      });
      await loadSnapshot(true);
      notify(
        res.state === 'connected' ? 'Gemini Connected' : 'Gemini Status Checked',
        res.detail,
        res.state === 'connected' ? 'success' : 'warning'
      );
    } catch (err: any) {
      notify('Health Check Failed', err?.message || 'Unable to verify Gemini.', 'warning');
    } finally {
      setCheckingGemini(false);
    }
  };

  const handleUpdateMode = async (mode: 'monitor' | 'safe_auto' | 'approval') => {
    if (!activeProject) return;
    setBusyId('mode');
    try {
      await devApiRequest('/api/dev/guardian/projects', {
        method: 'PUT',
        body: JSON.stringify({ projectId: activeProject.projectId, mode }),
      });
      await loadSnapshot(true);
      notify('Repair Mode Updated', `Switched to ${mode.replace('_', ' ').toUpperCase()}.`, 'success');
    } catch (err: any) {
      notify('Update Failed', err?.message || 'Could not update repair mode.', 'warning');
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateModel = async (model: 'gemini-helium' | 'gemini-3.5-flash-lite') => {
    if (!activeProject) return;
    setBusyId('model');
    try {
      await devApiRequest('/api/dev/guardian/projects', {
        method: 'PUT',
        body: JSON.stringify({ projectId: activeProject.projectId, model }),
      });
      await loadSnapshot(true);
      notify('AI Model Updated', `Active Guardian model set to ${model}.`, 'success');
    } catch (err: any) {
      notify('Update Failed', err?.message || 'Could not update model.', 'warning');
    } finally {
      setBusyId(null);
    }
  };

  const handleKillSwitch = async () => {
    if (!activeProject) return;
    const next = !activeProject.killSwitch;
    setBusyId('kill');
    try {
      await devApiRequest('/api/dev/guardian/kill-switch', {
        method: 'POST',
        body: JSON.stringify({ projectId: activeProject.projectId, enabled: next }),
      });
      await loadSnapshot(true);
      notify(
        next ? 'Emergency Kill Switch ON' : 'Guardian Resumed',
        next
          ? 'All background AI queues cleared and paused. Website unaffected.'
          : 'Background self-healing monitoring resumed.',
        next ? 'warning' : 'success'
      );
    } catch (err: any) {
      notify('Failed', err?.message || 'Could not toggle kill switch.', 'warning');
    } finally {
      setBusyId(null);
    }
  };

  const handleAnalyzeExistingError = async (errItem: any) => {
    setBusyId(errItem.id);
    try {
      await devApiRequest('/api/dev/guardian/analyze', {
        method: 'POST',
        body: JSON.stringify({
          projectId: activeProject?.projectId,
          errorId: errItem.id,
        }),
      });
      setSubTab('repairs');
      await loadSnapshot(true);
      notify('Queued for Analysis', 'Processing asynchronously in background worker.', 'info');
    } catch (err: any) {
      notify('Analysis Failed', err?.message || 'Could not queue error.', 'warning');
    } finally {
      setBusyId(null);
    }
  };

  const handleRepairAction = async (
    repairId: string,
    action: 'approve' | 'reject' | 'rollback' | 'verify'
  ) => {
    setBusyId(`${repairId}-${action}`);
    try {
      await devApiRequest(`/api/dev/guardian/repairs/${repairId}/${action}`, {
        method: 'POST',
      });
      await loadSnapshot(true);
      notify('Repair Updated', `Action "${action}" executed cleanly.`, 'success');
    } catch (err: any) {
      notify('Action Failed', err?.message || `Could not ${action} repair.`, 'warning');
    } finally {
      setBusyId(null);
    }
  };

  const handleMarkAllRead = async () => {
    await devApiRequest('/api/dev/guardian/notifications/read', {
      method: 'POST',
      body: JSON.stringify({ id: 'all' }),
    });
    await loadSnapshot(true);
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectForm.name.trim()) return;
    setBusyId('create-project');
    try {
      const res = await devApiRequest<{ project: any }>('/api/dev/guardian/projects', {
        method: 'PUT',
        body: JSON.stringify(projectForm),
      });
      setProjectModalOpen(false);
      setProjectForm({
        name: '',
        type: 'ecommerce',
        domain: '',
        mode: 'approval',
        model: 'gemini-helium',
        perfBudgetMs: 500,
        githubRepo: '',
        vercelProjectId: '',
      });
      if (res.project?.projectId) setSelectedProjectId(res.project.projectId);
      await loadSnapshot(true);
      notify('Project Registered', `${res.project?.name} added to AK AI Guardian.`, 'success');
    } catch (err: any) {
      notify('Save Failed', err?.message || 'Could not save project.', 'warning');
    } finally {
      setBusyId(null);
    }
  };

  const filteredRepairs = useMemo(() => {
    if (repairFilter === 'pending') return repairs.filter((r) => r.status === 'awaiting_approval');
    if (repairFilter === 'failed') return repairs.filter((r) => r.status === 'failed' || r.status === 'rolled_back');
    if (repairFilter === 'verified') return repairs.filter((r) => r.status === 'verified' || r.status === 'pr_created');
    return repairs;
  }, [repairs, repairFilter]);

  const perfChartData = useMemo(() => {
    return [...perfSamples]
      .slice(0, 20)
      .reverse()
      .map((s) => ({
        time: new Date(s.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        lcp: s.lcp,
        ttfb: s.ttfb,
        inp: s.inp,
      }));
  }, [perfSamples]);

  const subNav: Array<{ id: GuardianSubTab; label: string; icon: any; badge?: number }> = [
    { id: 'overview', label: 'Overview', icon: Cpu },
    { id: 'repairs', label: 'Repairs & Approvals', icon: Wrench, badge: pendingApprovals.length },
    { id: 'apis', label: 'API Setup Center', icon: PlugZap, badge: missingApis.length },
    { id: 'deploys', label: 'GitHub & Deploys', icon: GitBranch },
    { id: 'perf', label: 'Performance & Usage', icon: Gauge },
    { id: 'projects', label: 'Projects', icon: Layers },
    { id: 'audit', label: 'Alerts & Audit', icon: History, badge: snapshot?.unreadNotifications || 0 },
  ];

  const renderBadge = (state: string) => {
    const info = INTEGRATION_LABELS[state] || {
      label: state.replace(/_/g, ' '),
      color: 'text-slate-300 border-slate-700 bg-slate-800/50',
    };
    return (
      <span className={`px-2 py-0.5 rounded-md border text-[11px] font-mono whitespace-nowrap ${info.color}`}>
        {info.label}
      </span>
    );
  };

  if (loading && !snapshot) {
    return (
      <div className="py-16 text-center text-sm text-cyan-300/80 font-mono">
        Initializing AK AI Guardian telemetry...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Command Banner */}
      <div className="bg-[#070B14] border border-cyan-500/20 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-sky-500/20 to-cyan-400/10 border border-cyan-400/30 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-cyan-400" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-lg font-bold text-white tracking-tight">
                AK AI Guardian
              </h2>
              <span className="text-[11px] font-mono tracking-widest text-cyan-400">
                DETECT • ANALYZE • REPAIR • PROTECT
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Isolated background self-healing architecture. Main storefront never depends on AI availability.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Project Switcher */}
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-[#0C1322] border border-slate-700/80 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
          >
            {(snapshot?.projects || []).map((p: any) => (
              <option key={p.projectId} value={p.projectId}>
                {p.name} ({p.type})
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={busyId === 'kill'}
            onClick={handleKillSwitch}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              activeProject?.killSwitch
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25'
                : 'bg-red-500/15 border-red-500/40 text-red-300 hover:bg-red-500/25'
            }`}
          >
            {activeProject?.killSwitch ? (
              <>
                <PlayCircle className="w-3.5 h-3.5" />
                <span>Resume AI</span>
              </>
            ) : (
              <>
                <PauseCircle className="w-3.5 h-3.5" />
                <span>Kill Switch</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => loadSnapshot(true)}
            className="px-3 py-1.5 rounded-lg bg-[#0C1322] border border-slate-700/80 text-xs text-slate-200 hover:border-cyan-500/50 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-cyan-400' : ''}`} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* Missing Gemini Notice (honest, never asks for secret input in UI) */}
      {gemini.state === 'missing_api' && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs">
              <div className="font-semibold text-amber-200">Gemini API Not Configured</div>
              <p className="text-amber-100/80 mt-0.5">
                AI automatic debugging is currently unavailable. Your website is operating normally. Add{' '}
                <span className="font-mono text-white">GEMINI_API_KEY</span> in your secure server environment to activate AI analysis.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSubTab('apis')}
            className="px-3 py-1.5 rounded-lg border border-amber-400/40 text-xs text-amber-200 hover:bg-amber-500/15 whitespace-nowrap shrink-0"
          >
            Open Setup Center
          </button>
        </div>
      )}

      {/* Sub-Navigation Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-800/80">
        {subNav.map((item) => {
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`relative px-3.5 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                active
                  ? 'bg-sky-500/15 text-cyan-300 border border-cyan-500/30'
                  : 'text-slate-400 hover:text-white border border-transparent hover:bg-slate-800/40'
              }`}
            >
              <item.icon className="w-3.5 h-3.5 shrink-0" />
              <span>{item.label}</span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span className="font-mono text-[11px] tabular-nums text-amber-300">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={subTab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="space-y-5"
        >
          {/* OVERVIEW */}
          {subTab === 'overview' && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-[#0C1322] border border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Gemini Engine</div>
                  <div className="mt-2">{renderBadge(gemini.state || 'missing_api')}</div>
                  <div className="text-[11px] font-mono text-slate-400 mt-2 truncate">
                    Model: {activeProject?.model || 'gemini-helium'}
                  </div>
                </div>

                <div className="bg-[#0C1322] border border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Async Worker & Queue</div>
                  <div className="font-mono text-2xl font-bold text-white tabular-nums mt-1">
                    {worker.queueDepth || 0} / {worker.maxQueueSize || 25}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    {activeProject?.killSwitch
                      ? 'Paused (kill switch)'
                      : worker.circuitOpen
                      ? 'Circuit cooling down'
                      : worker.healthy
                      ? 'Isolated & healthy'
                      : 'Worker degraded'}
                  </div>
                </div>

                <div className="bg-[#0C1322] border border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Pending Approvals</div>
                  <div className="font-mono text-2xl font-bold text-amber-300 tabular-nums mt-1">
                    {pendingApprovals.length}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubTab('repairs')}
                    className="text-[11px] text-cyan-400 hover:underline mt-1"
                  >
                    Review queue →
                  </button>
                </div>

                <div className="bg-[#0C1322] border border-slate-800 rounded-xl p-4">
                  <div className="text-xs text-slate-400">Live Telemetry Stream</div>
                  <div className="font-mono text-sm font-semibold text-white mt-2">
                    {sseConnected ? 'SSE Live' : 'Polling Fallback'}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
                    Overhead: {perfSummary.avgOverheadMs || 0} ms avg
                  </div>
                </div>
              </div>

              {/* Policy & Mode Control */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 bg-[#0C1322] border border-slate-800 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-white">Automatic Fix Mode</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Auth, payments, admin permissions, database & security always require approval.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      {
                        id: 'monitor' as const,
                        title: 'Mode A — Monitor',
                        desc: 'Detect & alert only. Zero code changes.',
                      },
                      {
                        id: 'safe_auto' as const,
                        title: 'Mode B — Safe Auto',
                        desc: 'Low-risk UI bugs on isolated draft PR branch.',
                      },
                      {
                        id: 'approval' as const,
                        title: 'Mode C — Approval',
                        desc: 'Analyze & test fixes, wait for your sign-off.',
                      },
                    ].map((m) => {
                      const active = activeProject?.mode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          disabled={busyId === 'mode'}
                          onClick={() => handleUpdateMode(m.id)}
                          className={`text-left p-3.5 rounded-xl border transition-colors ${
                            active
                              ? 'bg-sky-500/15 border-cyan-400/50 text-white'
                              : 'bg-[#070B14] border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <div className="text-xs font-semibold">{m.title}</div>
                          <div className="text-[11px] text-slate-400 mt-1 leading-relaxed">{m.desc}</div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-slate-400">
                      Preferred Server Model:
                    </div>
                    <div className="flex items-center gap-2">
                      {(['gemini-helium', 'gemini-3.5-flash-lite'] as const).map((modelName) => (
                        <button
                          key={modelName}
                          type="button"
                          disabled={busyId === 'model'}
                          onClick={() => handleUpdateModel(modelName)}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-mono border transition-colors ${
                            activeProject?.model === modelName
                              ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-300'
                              : 'bg-[#070B14] border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {modelName}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Unresolved Errors Quick Analyzer */}
                <div className="lg:col-span-5 bg-[#0C1322] border border-slate-800 rounded-xl p-5 flex flex-col">
                  <h3 className="text-sm font-bold text-white mb-1 flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-cyan-400" />
                    <span>Analyze Captured Error</span>
                  </h3>
                  <p className="text-[11px] text-slate-400 mb-3">
                    Queue any logged bug for background Gemini root-cause analysis.
                  </p>
                  <div className="space-y-2 flex-1 max-h-56 overflow-y-auto pr-1">
                    {errorLogs.filter((e) => !e.resolved).slice(0, 6).map((errItem) => (
                      <div
                        key={errItem.id}
                        className="p-2.5 rounded-lg bg-[#070B14] border border-slate-800 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="text-slate-200 truncate">{errItem.message}</div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {errItem.source} · {errItem.severity} · ×{errItem.occurrences || 1}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={busyId === errItem.id}
                          onClick={() => handleAnalyzeExistingError(errItem)}
                          className="px-2.5 py-1 rounded-md border border-cyan-500/40 text-cyan-300 text-[11px] hover:bg-cyan-500/15 shrink-0"
                        >
                          {busyId === errItem.id ? 'Queuing...' : 'Analyze'}
                        </button>
                      </div>
                    ))}
                    {errorLogs.filter((e) => !e.resolved).length === 0 && (
                      <div className="py-8 text-center text-xs text-emerald-400 flex items-center justify-center gap-2">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>No unresolved errors to analyze right now</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Zero-Impact Guarantee Summary */}
              <div className="bg-[#0C1322] border border-slate-800 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">Zero Visitor Impact</div>
                    <p className="text-slate-400 mt-0.5">
                      Never invokes Gemini on page loads, login, or checkout. Bounded async queue with circuit breaker.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">Secret Redaction Active</div>
                    <p className="text-slate-400 mt-0.5">
                      Tokens, passwords, URIs, and API keys are stripped before logging or AI diagnosis.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <GitBranch className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">Isolated Branch Safety</div>
                    <p className="text-slate-400 mt-0.5">
                      Never overwrites main directly. Proposals use isolated draft PR branches with verification gates.
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* REPAIRS & APPROVALS */}
          {subTab === 'repairs' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 p-1 bg-[#0C1322] border border-slate-800 rounded-lg">
                  {(['all', 'pending', 'verified', 'failed'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setRepairFilter(f)}
                      className={`px-3 py-1 rounded-md text-xs capitalize transition-colors ${
                        repairFilter === f ? 'bg-sky-500/20 text-cyan-300' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {f === 'pending' ? `Pending (${pendingApprovals.length})` : f}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                  {repairs.length} total repair records
                </span>
              </div>

              {filteredRepairs.length === 0 ? (
                <div className="bg-[#0C1322] border border-slate-800 rounded-xl py-14 px-6 text-center space-y-2">
                  <Wrench className="w-7 h-7 text-slate-500 mx-auto" />
                  <div className="text-sm font-semibold text-white">No repair records match this filter</div>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    When critical errors occur or you trigger "Analyze" on a bug log, AK AI Guardian creates isolated repair proposals with root cause analysis, diffs, and test checks here.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredRepairs.map((rep) => (
                    <div key={rep.repairId} className="bg-[#0C1322] border border-slate-800 rounded-xl p-5 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] text-slate-500">{rep.repairId}</span>
                            <span
                              className={`px-2 py-0.5 rounded border text-[11px] font-mono ${
                                REPAIR_STATUS_STYLE[rep.status] || 'text-slate-300 border-slate-700'
                              }`}
                            >
                              {rep.status.replace(/_/g, ' ')}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400">
                              risk: {rep.riskLevel}
                            </span>
                            {rep.confidence > 0 && (
                              <span className="text-[11px] font-mono text-cyan-400 tabular-nums">
                                confidence: {rep.confidence}%
                              </span>
                            )}
                          </div>
                          <h4 className="text-sm font-bold text-white mt-1.5 break-words">{rep.title}</h4>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {rep.status === 'awaiting_approval' && (
                            <>
                              <button
                                type="button"
                                disabled={busyId === `${rep.repairId}-approve`}
                                onClick={() => handleRepairAction(rep.repairId, 'approve')}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-xs hover:bg-emerald-600/30 inline-flex items-center gap-1"
                              >
                                <ThumbsUp className="w-3.5 h-3.5" />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                disabled={busyId === `${rep.repairId}-reject`}
                                onClick={() => handleRepairAction(rep.repairId, 'reject')}
                                className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-xs hover:text-white inline-flex items-center gap-1"
                              >
                                <ThumbsDown className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            disabled={busyId === `${rep.repairId}-verify`}
                            onClick={() => handleRepairAction(rep.repairId, 'verify')}
                            className="px-3 py-1.5 rounded-lg border border-cyan-500/40 text-cyan-300 text-xs hover:bg-cyan-500/15 inline-flex items-center gap-1"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Verify</span>
                          </button>
                          {rep.status !== 'rolled_back' && rep.status !== 'rejected' && (
                            <button
                              type="button"
                              disabled={busyId === `${rep.repairId}-rollback`}
                              onClick={() => handleRepairAction(rep.repairId, 'rollback')}
                              className="px-3 py-1.5 rounded-lg border border-orange-500/40 text-orange-300 text-xs hover:bg-orange-500/15 inline-flex items-center gap-1"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Rollback</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                        <div className="p-3.5 rounded-lg bg-[#070B14] border border-slate-800/80 space-y-1.5">
                          <div className="text-[11px] font-mono text-cyan-400">DIAGNOSIS & ROOT CAUSE</div>
                          <p className="text-slate-200 leading-relaxed">{rep.rootCause || rep.diagnosis}</p>
                          {rep.repairStrategy && (
                            <p className="text-slate-400 mt-1">{rep.repairStrategy}</p>
                          )}
                        </div>

                        <div className="p-3.5 rounded-lg bg-[#070B14] border border-slate-800/80 space-y-2">
                          <div className="text-[11px] font-mono text-cyan-400">VERIFICATION CHECKS</div>
                          {(rep.testResults || []).length === 0 ? (
                            <div className="text-slate-500">Not verified yet. Click Verify to run policy & health checks.</div>
                          ) : (
                            <div className="space-y-1.5">
                              {rep.testResults.map((t: any, idx: number) => (
                                <div key={idx} className="flex items-start gap-2">
                                  {t.status === 'passed' ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                                  ) : t.status === 'failed' ? (
                                    <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                                  ) : (
                                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                                  )}
                                  <div className="min-w-0">
                                    <span className="font-medium text-slate-200">{t.name}:</span>{' '}
                                    <span className="text-slate-400">{t.detail}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {rep.diffPreview && (
                        <div>
                          <div className="text-[11px] font-mono text-slate-400 mb-1.5">
                            Proposed Unified Diff Preview {rep.targetFiles?.length ? `(${rep.targetFiles.join(', ')})` : ''}
                          </div>
                          <pre className="p-3 rounded-lg bg-[#050810] border border-slate-800 font-mono text-[11px] text-cyan-100/90 overflow-x-auto max-h-56 whitespace-pre-wrap">
                            {rep.diffPreview}
                          </pre>
                        </div>
                      )}

                      {rep.githubPrUrl && (
                        <a
                          href={rep.githubPrUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:underline"
                        >
                          <GitBranch className="w-3.5 h-3.5" />
                          <span>Open Draft PR on {rep.githubBranch}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* API SETUP CENTER */}
          {subTab === 'apis' && (
            <div className="space-y-4">
              <div className="bg-[#0C1322] border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-slate-300">
                  Secrets are configured strictly on the server via environment variables — never pasted in browser UI.
                </div>
                <button
                  type="button"
                  disabled={checkingGemini}
                  onClick={handleVerifyGemini}
                  className="px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#050A14] font-semibold text-xs inline-flex items-center gap-1.5 shrink-0"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${checkingGemini ? 'animate-spin' : ''}`} />
                  <span>{checkingGemini ? 'Checking Gemini...' : 'Verify Gemini Connection'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {integrations.map((intg) => (
                  <div key={intg.id} className="bg-[#0C1322] border border-slate-800 rounded-xl p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-bold text-white">{intg.name}</h4>
                        <div className="text-[11px] text-slate-400 mt-0.5">{intg.affectedFeature}</div>
                      </div>
                      {renderBadge(intg.state)}
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{intg.detail}</p>
                    <div className="text-[11px] text-slate-400 leading-relaxed">
                      <span className="text-slate-200 font-medium">Why needed:</span> {intg.whyNeeded}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(intg.envVars || []).map((v: string) => (
                        <span
                          key={v}
                          className="px-2 py-0.5 rounded bg-[#070B14] border border-slate-700 font-mono text-[11px] text-cyan-300"
                        >
                          {v}
                        </span>
                      ))}
                    </div>
                    <div className="pt-2 border-t border-slate-800/80 text-[11px] text-slate-400">
                      {intg.setupInstructions}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* GITHUB & DEPLOYS */}
          {subTab === 'deploys' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {integrations
                  .filter((i) => i.id === 'github' || i.id === 'vercel')
                  .map((i) => (
                    <div key={i.id} className="bg-[#0C1322] border border-slate-800 rounded-xl p-5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-white">{i.name}</h3>
                        {renderBadge(i.state)}
                      </div>
                      <p className="text-xs text-slate-400">{i.detail}</p>
                      <div className="text-[11px] text-slate-500">{i.setupInstructions}</div>
                    </div>
                  ))}
              </div>

              <div className="bg-[#0C1322] border border-slate-800 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">Recent Vercel Deployments</h3>
                  <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                    {deployments.length} records
                  </span>
                </div>
                {deployments.length === 0 ? (
                  <div className="py-10 px-6 text-center text-xs text-slate-400">
                    Connect <span className="font-mono text-cyan-300">VERCEL_TOKEN</span> and{' '}
                    <span className="font-mono text-cyan-300">VERCEL_PROJECT_ID</span> in server environment secrets to inspect live deployments and rollback targets.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="border-b border-slate-800 text-slate-400">
                        <tr>
                          <th className="px-5 py-2.5 font-medium">State</th>
                          <th className="px-5 py-2.5 font-medium">Target</th>
                          <th className="px-5 py-2.5 font-medium">Commit</th>
                          <th className="px-5 py-2.5 font-medium text-right">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {deployments.map((d) => (
                          <tr key={d.uid}>
                            <td className="px-5 py-2.5 font-mono text-cyan-300">{d.state}</td>
                            <td className="px-5 py-2.5 text-slate-300">{d.target}</td>
                            <td className="px-5 py-2.5 text-slate-400 truncate max-w-xs">
                              {d.commitMessage || d.url}
                            </td>
                            <td className="px-5 py-2.5 text-right font-mono text-slate-500 tabular-nums">
                              {d.createdAt ? new Date(d.createdAt).toLocaleString() : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PERFORMANCE & USAGE */}
          {subTab === 'perf' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
                {[
                  { label: 'Avg LCP', value: `${perfSummary.avgLcp || 0} ms`, note: 'Target < 2500ms' },
                  { label: 'Avg INP', value: `${perfSummary.avgInp || 0} ms`, note: 'Target < 200ms' },
                  { label: 'Avg CLS', value: `${perfSummary.avgCls || 0}`, note: 'Target < 0.1' },
                  { label: 'Avg TTFB', value: `${perfSummary.avgTtfb || 0} ms`, note: `Budget ${activeProject?.perfBudgetMs || 500}ms` },
                  { label: 'Server RAM', value: `${perfSummary.serverMemoryMb || 0} MB`, note: `Heap ${perfSummary.heapUsedMb || 0} MB` },
                  { label: 'AI Est. Tokens', value: `${usage.totalTokens || 0}`, note: `~$${usage.estimatedCostUsd || 0} est.` },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-[#0C1322] border border-slate-800 rounded-xl p-4">
                    <div className="text-[11px] text-slate-400">{kpi.label}</div>
                    <div className="font-mono text-lg font-bold text-white tabular-nums mt-1">{kpi.value}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">{kpi.note}</div>
                  </div>
                ))}
              </div>

              <div className="bg-[#0C1322] border border-slate-800 rounded-xl p-5">
                <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-4">
                  <Activity className="w-4 h-4 text-cyan-400" />
                  <span>Real Visitor Core Web Vitals (Sampled)</span>
                </h3>
                {perfChartData.length === 0 ? (
                  <div className="py-12 text-center text-xs text-slate-400">
                    Waiting for sampled visitor telemetry samples from the storefront (sent asynchronously on page hide).
                  </div>
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={perfChartData}>
                        <defs>
                          <linearGradient id="gLcp" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#0EA5E9" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#0EA5E9" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="gTtfb" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#22D3EE" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#22D3EE" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
                        <XAxis dataKey="time" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={{ backgroundColor: '#070B14', borderColor: '#334155', borderRadius: '10px', fontSize: '12px' }} />
                        <Area type="monotone" dataKey="lcp" name="LCP (ms)" stroke="#0EA5E9" fill="url(#gLcp)" strokeWidth={2} />
                        <Area type="monotone" dataKey="ttfb" name="TTFB (ms)" stroke="#22D3EE" fill="url(#gTtfb)" strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="bg-[#0C1322] border border-slate-800 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">Gemini API Call & Usage Log</h3>
                  <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                    {usage.totalCalls} calls · estimated tokens
                  </span>
                </div>
                {(usage.logs || []).length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-500">No Gemini API calls recorded yet.</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="border-b border-slate-800 text-slate-400">
                        <tr>
                          <th className="px-5 py-2 font-medium">Model</th>
                          <th className="px-5 py-2 font-medium">Status</th>
                          <th className="px-5 py-2 font-medium text-right">Est. Tokens</th>
                          <th className="px-5 py-2 font-medium text-right">Latency</th>
                          <th className="px-5 py-2 font-medium text-right">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {usage.logs.slice(0, 20).map((u: any) => (
                          <tr key={u.id}>
                            <td className="px-5 py-2 font-mono text-cyan-300">{u.model}</td>
                            <td className="px-5 py-2 font-mono text-slate-300">{u.status}</td>
                            <td className="px-5 py-2 text-right font-mono tabular-nums text-white">{u.estimatedTokens}</td>
                            <td className="px-5 py-2 text-right font-mono tabular-nums text-slate-400">{u.latencyMs} ms</td>
                            <td className="px-5 py-2 text-right font-mono text-slate-500 tabular-nums">
                              {new Date(u.createdAt).toLocaleTimeString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* MULTI-PROJECT SUPPORT */}
          {subTab === 'projects' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-white">Managed Websites & Projects</h3>
                  <p className="text-[11px] text-slate-400">
                    Supports e-commerce, school portals, SaaS apps, business websites & custom stacks.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setProjectModalOpen(true)}
                  className="px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#050A14] font-semibold text-xs inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Project</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {(snapshot?.projects || []).map((p: any) => (
                  <div
                    key={p.projectId}
                    className={`bg-[#0C1322] border rounded-xl p-5 space-y-3 ${
                      activeProject?.projectId === p.projectId ? 'border-cyan-400/60' : 'border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-white">{p.name}</h4>
                        <div className="text-[11px] font-mono text-cyan-400 mt-0.5">
                          {p.type} · {p.mode}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProjectId(p.projectId);
                          setSubTab('overview');
                        }}
                        className="px-2.5 py-1 rounded border border-slate-700 text-[11px] text-slate-200 hover:border-cyan-400"
                      >
                        Manage
                      </button>
                    </div>
                    <div className="text-xs text-slate-400 truncate">{p.domain || 'No domain specified'}</div>
                    <div className="flex flex-wrap gap-2 text-[11px] font-mono text-slate-400">
                      <span>Model: {p.model}</span>
                      <span>·</span>
                      <span>Budget: {p.perfBudgetMs}ms</span>
                      {p.killSwitch && <span className="text-red-400">· PAUSED</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ALERTS & AUDIT LOG */}
          {subTab === 'audit' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-[#0C1322] border border-slate-800 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Bell className="w-4 h-4 text-cyan-400" />
                    <span>Real-Time Notifications</span>
                  </h3>
                  {notifications.some((n) => !n.read) && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="text-xs text-cyan-400 hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="divide-y divide-slate-800/70 max-h-96 overflow-y-auto">
                  {notifications.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-500">No Guardian notifications yet.</div>
                  ) : (
                    notifications.map((n) => (
                      <div key={n.id} className={`p-4 text-xs ${n.read ? 'opacity-60' : ''}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-white">{n.title}</span>
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {new Date(n.createdAt).toLocaleTimeString()}
                          </span>
                        </div>
                        <p className="text-slate-400 mt-1">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="bg-[#0C1322] border border-slate-800 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-800">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-sky-400" />
                    <span>Action Audit Trail</span>
                  </h3>
                </div>
                <div className="divide-y divide-slate-800/70 max-h-96 overflow-y-auto">
                  {audits.length === 0 ? (
                    <div className="py-10 text-center text-xs text-slate-500">No audit actions logged yet.</div>
                  ) : (
                    audits.map((a) => (
                      <div key={a.id} className="p-3.5 text-xs space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-cyan-300">{a.action}</span>
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {new Date(a.createdAt).toLocaleTimeString()}
                          </span>
                        </div>
                        <div className="text-slate-300">{a.details}</div>
                        <div className="text-[11px] font-mono text-slate-500">actor: {a.actor}</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Add Project Modal */}
      <AnimatePresence>
        {projectModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          >
            <motion.form
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onSubmit={handleCreateProject}
              className="w-full max-w-md bg-[#0C1322] border border-slate-700 rounded-2xl p-6 space-y-3.5 text-xs"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">Register Website / Project</h3>
                <button type="button" onClick={() => setProjectModalOpen(false)} className="text-slate-400 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                required
                value={projectForm.name}
                onChange={(e) => setProjectForm({ ...projectForm, name: e.target.value })}
                placeholder="Project name (e.g. City School Portal)"
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-700 text-white"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={projectForm.type}
                  onChange={(e) => setProjectForm({ ...projectForm, type: e.target.value as any })}
                  className="px-3 py-2 rounded-lg bg-[#070B14] border border-slate-700 text-white"
                >
                  <option value="ecommerce">E-Commerce</option>
                  <option value="school">School System</option>
                  <option value="business">Business Site</option>
                  <option value="saas">SaaS App</option>
                  <option value="custom">Custom Stack</option>
                </select>
                <select
                  value={projectForm.mode}
                  onChange={(e) => setProjectForm({ ...projectForm, mode: e.target.value as any })}
                  className="px-3 py-2 rounded-lg bg-[#070B14] border border-slate-700 text-white"
                >
                  <option value="monitor">Mode A — Monitor</option>
                  <option value="safe_auto">Mode B — Safe Auto</option>
                  <option value="approval">Mode C — Approval</option>
                </select>
              </div>
              <input
                type="text"
                value={projectForm.domain}
                onChange={(e) => setProjectForm({ ...projectForm, domain: e.target.value })}
                placeholder="https://example.com"
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-700 text-white"
              />
              <input
                type="text"
                value={projectForm.githubRepo}
                onChange={(e) => setProjectForm({ ...projectForm, githubRepo: e.target.value })}
                placeholder="Optional GitHub repo (owner/repo)"
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-700 text-white font-mono"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setProjectModalOpen(false)}
                  className="px-3.5 py-2 rounded-lg border border-slate-700 text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === 'create-project'}
                  className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#050A14] font-semibold"
                >
                  Save Project
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
