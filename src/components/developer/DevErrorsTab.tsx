import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { devApiRequest } from '../../services/api';

interface DevErrorsTabProps {
  errors: any[];
  summary: {
    total: number;
    unresolved: number;
    critical: number;
    frontend: number;
    backend: number;
    api: number;
  };
  onRefresh: () => Promise<void>;
  notify: (title: string, msg: string, type?: 'info' | 'success' | 'warning') => void;
  onAnalyzeWithGuardian?: () => void;
}

export const DevErrorsTab: React.FC<DevErrorsTabProps> = ({
  errors,
  summary,
  onRefresh,
  notify,
  onAnalyzeWithGuardian,
}) => {
  const [sourceFilter, setSourceFilter] = useState<'all' | 'frontend' | 'backend' | 'api'>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'error' | 'warning'>('all');
  const [showResolved, setShowResolved] = useState(false);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return errors.filter((e) => {
      if (!showResolved && e.resolved) return false;
      if (sourceFilter !== 'all' && e.source !== sourceFilter) return false;
      if (severityFilter !== 'all' && e.severity !== severityFilter) return false;
      if (q && !`${e.message} ${e.route} ${e.component || ''} ${e.stack || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [errors, showResolved, sourceFilter, severityFilter, search]);

  const handleResolve = async (id: string) => {
    try {
      await devApiRequest(`/api/dev/errors/${id}/resolve`, { method: 'PATCH' });
      await onRefresh();
      notify('Issue resolved', 'Marked bug as resolved.', 'success');
    } catch (err: any) {
      notify('Failed', err?.message || 'Could not resolve error.', 'warning');
    }
  };

  const handleClearResolved = async () => {
    try {
      const res = await devApiRequest<{ removed: number }>('/api/dev/errors/clear-resolved', {
        method: 'POST',
      });
      await onRefresh();
      notify('Cleaned up', `Removed ${res.removed || 0} resolved issues.`, 'info');
    } catch (err: any) {
      notify('Failed', err?.message || 'Could not clear resolved issues.', 'warning');
    }
  };

  const handleCopyReport = async (errItem: any) => {
    const report = [
      `[${errItem.severity.toUpperCase()}] ${errItem.source.toUpperCase()} — ${errItem.message}`,
      `Route: ${errItem.method ? `${errItem.method} ` : ''}${errItem.route || '/'}`,
      `Status: ${errItem.statusCode || 'N/A'} | Occurrences: ${errItem.occurrences || 1}`,
      `Component: ${errItem.component || 'N/A'}`,
      `Last Seen: ${errItem.lastSeenAt || errItem.createdAt}`,
      `User Agent: ${errItem.userAgent || 'N/A'}`,
      errItem.stack ? `\nStack Trace:\n${errItem.stack}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(report);
      notify('Copied', 'Debug report copied to clipboard.', 'success');
    } catch {
      notify('Copy failed', 'Select the text manually.', 'warning');
    }
  };

  const handleExportCsv = () => {
    const rows = [
      ['Severity', 'Source', 'Message', 'Route', 'Status', 'Occurrences', 'Resolved', 'Last Seen'],
      ...errors.map((e) => [
        e.severity,
        e.source,
        String(e.message || '').replace(/"/g, '""'),
        e.route || '',
        String(e.statusCode || ''),
        String(e.occurrences || 1),
        e.resolved ? 'Yes' : 'No',
        e.lastSeenAt || e.createdAt || '',
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pak-tajarat-errors-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const severityColor = (sev: string) =>
    sev === 'critical'
      ? 'text-red-400'
      : sev === 'error'
      ? 'text-amber-400'
      : 'text-sky-400';

  return (
    <div className="space-y-6">
      {/* Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0E1525] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Open Bugs & Errors</div>
          <div className="text-2xl font-bold text-white font-mono tabular-nums mt-1.5">
            {summary.unresolved}
          </div>
          <div className="text-[11px] text-slate-400 mt-1 tabular-nums">
            {summary.critical} critical priority
          </div>
        </div>
        <div className="bg-[#0E1525] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Frontend Glitches</div>
          <div className="text-2xl font-bold text-white font-mono tabular-nums mt-1.5">
            {summary.frontend}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">UI crashes & JS runtime</div>
        </div>
        <div className="bg-[#0E1525] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">API Failures</div>
          <div className="text-2xl font-bold text-white font-mono tabular-nums mt-1.5">
            {summary.api}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">HTTP 5xx & network errors</div>
        </div>
        <div className="bg-[#0E1525] border border-slate-800 rounded-xl p-4">
          <div className="text-xs text-slate-400">Backend Exceptions</div>
          <div className="text-2xl font-bold text-white font-mono tabular-nums mt-1.5">
            {summary.backend}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">Express & DB exceptions</div>
        </div>
      </div>

      {/* Controls Toolbar */}
      <div className="bg-[#0E1525] border border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#090E1A] border border-slate-800 rounded-lg">
            {(['all', 'frontend', 'api', 'backend'] as const).map((src) => (
              <button
                key={src}
                type="button"
                onClick={() => setSourceFilter(src)}
                className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                  sourceFilter === src ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {src}
              </button>
            ))}
          </div>

          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value as any)}
            className="px-3 py-1.5 rounded-lg bg-[#090E1A] border border-slate-800 text-xs text-slate-200"
          >
            <option value="all">All Severities</option>
            <option value="critical">Critical</option>
            <option value="error">Error</option>
            <option value="warning">Warning</option>
          </select>

          <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer ml-1">
            <input
              type="checkbox"
              checked={showResolved}
              onChange={(e) => setShowResolved(e.target.checked)}
              className="accent-emerald-500"
            />
            <span>Show Resolved</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search message or route..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#090E1A] border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
          <button
            type="button"
            onClick={handleClearResolved}
            className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Resolved</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Error Stream */}
      <div className="bg-[#0E1525] border border-slate-800 rounded-xl divide-y divide-slate-800/80 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-14 px-6 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
            <div className="text-sm font-semibold text-white">No open bugs or errors detected</div>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Frontend JavaScript errors, broken media loads, React crashes, failed API calls, and server exceptions are automatically captured here in real time.
            </p>
          </div>
        ) : (
          filtered.map((item) => {
            const expanded = expandedId === item.id;
            return (
              <div key={item.id} className="transition-colors hover:bg-slate-800/20">
                <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : item.id)}
                    className="flex-1 text-left min-w-0 flex items-start gap-3"
                  >
                    {item.severity === 'critical' ? (
                      <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    ) : (
                      <Bug className={`w-4 h-4 shrink-0 mt-0.5 ${severityColor(item.severity)}`} />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-white break-words line-clamp-2">
                        {item.message}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
                        <span className={severityColor(item.severity)}>{item.severity}</span>
                        <span>·</span>
                        <span>{item.source}</span>
                        {item.route && (
                          <>
                            <span>·</span>
                            <span className="truncate max-w-[220px]">
                              {item.method ? `${item.method} ` : ''}
                              {item.route}
                            </span>
                          </>
                        )}
                        <span>·</span>
                        <span>×{item.occurrences || 1}</span>
                        <span>·</span>
                        <span>{new Date(item.lastSeenAt || item.createdAt).toLocaleString()}</span>
                        {item.resolved && (
                          <>
                            <span>·</span>
                            <span className="text-emerald-400">resolved</span>
                          </>
                        )}
                      </div>
                    </div>
                    {expanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-500 shrink-0 mt-1" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500 shrink-0 mt-1" />
                    )}
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0 pl-7 sm:pl-0">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await devApiRequest('/api/dev/guardian/analyze', {
                            method: 'POST',
                            body: JSON.stringify({ errorId: item.id }),
                          });
                          notify('Sent to AK AI Guardian', 'Queued for background root-cause analysis.', 'info');
                          onAnalyzeWithGuardian?.();
                        } catch (err: any) {
                          notify('Queue failed', err?.message || 'Could not queue error.', 'warning');
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-md border border-cyan-500/40 text-[11px] text-cyan-300 hover:bg-cyan-500/15 inline-flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>AI Analyze</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyReport(item)}
                      className="px-2.5 py-1.5 rounded-md border border-slate-700 text-[11px] text-slate-300 hover:text-white inline-flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </button>
                    {!item.resolved && (
                      <button
                        type="button"
                        onClick={() => handleResolve(item.id)}
                        className="px-2.5 py-1.5 rounded-md bg-emerald-600/20 border border-emerald-600/40 text-[11px] text-emerald-300 hover:bg-emerald-600/30"
                      >
                        Resolve
                      </button>
                    )}
                  </div>
                </div>

                <AnimatePresence>
                  {expanded && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="px-4 pb-4 pl-11 space-y-2.5 text-[11px]">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-slate-400">
                          <div>
                            Component: <span className="text-slate-200 font-mono">{item.component || '—'}</span>
                          </div>
                          <div>
                            HTTP Status: <span className="text-slate-200 font-mono">{item.statusCode || '—'}</span>
                          </div>
                          <div>
                            Client IP: <span className="text-slate-200 font-mono">{item.ip || 'unknown'}</span>
                          </div>
                        </div>
                        {item.userAgent && (
                          <div className="text-slate-500 font-mono break-all">
                            UA: {item.userAgent}
                          </div>
                        )}
                        {item.stack ? (
                          <pre className="p-3 rounded-lg bg-[#080C14] border border-slate-800 text-slate-300 font-mono text-[11px] overflow-x-auto max-h-56 whitespace-pre-wrap break-all">
                            {item.stack}
                          </pre>
                        ) : (
                          <div className="text-slate-500 italic">No stack trace captured for this event.</div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
