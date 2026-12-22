// Lightweight client-side bug & glitch reporter sending bounded error diagnostics to /api/telemetry/error

let initialized = false;
const recentFingerprints = new Map<string, number>();
const DEDUPE_WINDOW_MS = 10_000;

export interface ErrorReportPayload {
  source?: 'frontend' | 'api';
  severity?: 'warning' | 'error' | 'critical';
  message: string;
  stack?: string;
  route?: string;
  component?: string;
  statusCode?: number;
  method?: string;
}

export function reportClientError(payload: ErrorReportPayload) {
  if (typeof window === 'undefined') return;
  const message = String(payload.message || '').trim().slice(0, 500);
  if (!message) return;

  // Skip noisy Vite dev WebSocket messages or recursive telemetry reports
  const route = String(payload.route || window.location.pathname || '/').slice(0, 200);
  if (
    route.includes('/api/telemetry/error') ||
    /\[vite\]/i.test(message) ||
    /ResizeObserver loop/i.test(message) ||
    /send was called before connect/i.test(message)
  ) {
    return;
  }

  const fingerprint = `${payload.source || 'frontend'}:${message}:${route}`;
  const now = Date.now();
  const prev = recentFingerprints.get(fingerprint);
  if (prev && now - prev < DEDUPE_WINDOW_MS) {
    return;
  }
  recentFingerprints.set(fingerprint, now);

  try {
    const body = JSON.stringify({
      source: payload.source || 'frontend',
      severity: payload.severity || 'error',
      message,
      stack: String(payload.stack || '').slice(0, 3000),
      route,
      component: String(payload.component || '').slice(0, 120),
      statusCode: Number(payload.statusCode || 0),
      method: String(payload.method || '').slice(0, 12),
    });
    void fetch('/api/telemetry/error', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'PakTajaratSPA' },
      body,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // never throw from error reporter
  }
}

export function initGlobalErrorReporter() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('error', (event) => {
    const err = event.error;
    const isResourceError = event.target && event.target !== window;
    if (isResourceError) {
      const el = event.target as HTMLElement;
      const tag = el.tagName?.toLowerCase() || 'resource';
      const src = (el as HTMLImageElement).src || (el as HTMLLinkElement).href || '';
      if (src && !src.includes('fonts.googleapis')) {
        reportClientError({
          source: 'frontend',
          severity: 'warning',
          message: `Failed to load ${tag}: ${src.slice(0, 180)}`,
          route: window.location.pathname,
          component: tag,
        });
      }
      return;
    }

    reportClientError({
      source: 'frontend',
      severity: 'error',
      message: event.message || err?.message || 'Runtime JavaScript error',
      stack: err?.stack || `${event.filename || ''}:${event.lineno || 0}:${event.colno || 0}`,
      route: window.location.pathname,
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const message =
      typeof reason === 'string'
        ? reason
        : reason?.message || 'Unhandled promise rejection';
    // Ignore normal expected auth validation messages if any leaked
    reportClientError({
      source: 'frontend',
      severity: 'error',
      message,
      stack: reason?.stack || '',
      route: window.location.pathname,
    });
  });
}
