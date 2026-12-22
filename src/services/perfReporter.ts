// Lightweight, zero-impact Core Web Vitals reporter for AK AI Guardian.
// Never blocks rendering, checkout, auth, or navigation; sampled & fires once on page hide.

interface PerfMetrics {
  route: string;
  lcp: number;
  inp: number;
  cls: number;
  ttfb: number;
  apiLatencyMs: number;
  overheadMs: number;
  device: string;
}

const SAMPLE_RATE = 0.25;
let initialized = false;

function detectDevice(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/ipad|tablet/i.test(ua)) return 'Tablet';
  if (/mobi|android|iphone|ipod/i.test(ua)) return 'Mobile';
  return 'Desktop';
}

export function initPerfReporter() {
  if (initialized || typeof window === 'undefined' || typeof performance === 'undefined') return;
  initialized = true;

  // Do not sample the developer console routes so storefront metrics stay honest
  if (window.location.pathname.startsWith('/21360')) return;

  // Respect sampling rate to minimize overhead on high-traffic stores
  if (Math.random() > SAMPLE_RATE) return;

  const initStart = performance.now();
  const metrics: PerfMetrics = {
    route: window.location.pathname || '/',
    lcp: 0,
    inp: 0,
    cls: 0,
    ttfb: 0,
    apiLatencyMs: 0,
    overheadMs: 0,
    device: detectDevice(),
  };

  let sent = false;
  const observers: PerformanceObserver[] = [];

  try {
    const navEntries = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    if (navEntries && navEntries.length > 0) {
      metrics.ttfb = Math.max(0, Math.round(navEntries[0].responseStart - navEntries[0].requestStart));
    }
  } catch {
    // ignore unsupported navigation timing
  }

  if (typeof PerformanceObserver !== 'undefined') {
    const supported = PerformanceObserver.supportedEntryTypes || [];

    // LCP
    if (supported.includes('largest-contentful-paint')) {
      try {
        const po = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          const last = entries[entries.length - 1] as any;
          if (last) metrics.lcp = Math.max(metrics.lcp, Math.round(last.renderTime || last.loadTime || last.startTime || 0));
        });
        po.observe({ type: 'largest-contentful-paint', buffered: true });
        observers.push(po);
      } catch {
        // unsupported option
      }
    }

    // CLS
    if (supported.includes('layout-shift')) {
      try {
        const po = new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as any[]) {
            if (!entry.hadRecentInput) {
              metrics.cls = Number((metrics.cls + Number(entry.value || 0)).toFixed(3));
            }
          }
        });
        po.observe({ type: 'layout-shift', buffered: true });
        observers.push(po);
      } catch {
        // unsupported option
      }
    }

    // INP approximation via event timing
    if (supported.includes('event')) {
      try {
        const po = new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as any[]) {
            const dur = Math.round(entry.duration || 0);
            if (dur > metrics.inp) metrics.inp = dur;
          }
        });
        po.observe({ type: 'event', buffered: true });
        observers.push(po);
      } catch {
        // unsupported option
      }
    }
  }

  metrics.overheadMs = Number((performance.now() - initStart).toFixed(2));

  const flush = () => {
    if (sent) return;
    sent = true;
    for (const po of observers) {
      try {
        po.disconnect();
      } catch {
        // ignore
      }
    }
    const payload = JSON.stringify({
      ...metrics,
      route: (window.location.pathname || '/').slice(0, 140),
    });

    try {
      if (typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([payload], { type: 'application/json' });
        navigator.sendBeacon('/api/telemetry/perf', blob);
        return;
      }
    } catch {
      // fall through to low-priority fetch
    }

    try {
      void fetch('/api/telemetry/perf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
        credentials: 'omit',
      }).catch(() => undefined);
    } catch {
      // never throw from telemetry
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
  });
  window.addEventListener('pagehide', flush, { once: true });
}
