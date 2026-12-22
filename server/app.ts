import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { connectMongoDB } from './db';
import { initializeStore } from './store';
import { attachSession, requireAdmin, setRateLimitListener, verifyCsrfForCookieMutation } from './auth';
import { createApiRouter, renderSitemapXml } from './routes';
import { createDevRouter } from './devRoutes';
import {
  blockedIpMiddleware,
  expressErrorCaptureMiddleware,
  logSecurityEvent,
  securityHeadersMiddleware,
  setErrorEnqueuedListener,
  threatDetectionMiddleware,
  trafficTrackerMiddleware,
} from './security';
import { enqueueErrorForAnalysis, getGuardianProject } from './guardianEngine';

let initPromise: Promise<void> | null = null;

export async function ensureStoreInitialized(): Promise<void> {
  if (!initPromise) {
    initPromise = (async () => {
      await connectMongoDB();
      await initializeStore();
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export function createExpressApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(securityHeadersMiddleware);
  app.use(blockedIpMiddleware);
  app.use(cookieParser());
  app.use(express.json({ limit: '4mb' }));
  app.use(threatDetectionMiddleware);
  app.use(trafficTrackerMiddleware);

  // Hook rate-limit lockouts into the live security monitor
  setRateLimitListener((req, ip, attempts) => {
    void logSecurityEvent({
      req,
      ip,
      type: 'rate_limited',
      severity: 'high',
      details: `Blocked brute-force attempt (${attempts} hits on ${req.path})`,
    });
  });

  // Zero-impact async hook: enqueue critical errors into AK AI Guardian when active
  setErrorEnqueuedListener((errRec) => {
    setImmediate(() => {
      void (async () => {
        const proj = await getGuardianProject();
        if (proj.killSwitch || proj.mode === 'monitor') return;
        await enqueueErrorForAnalysis({
          projectId: proj.projectId,
          errorId: errRec.id,
          source: errRec.source,
          severity: errRec.severity,
          message: errRec.message,
          stack: errRec.stack,
          route: errRec.route,
          component: errRec.component,
          actor: 'auto-detector',
        });
      })().catch(() => undefined);
    });
  });

  // Serve locally uploaded media assets safely when R2 is not configured
  app.use('/uploads', express.static(path.join(process.cwd(), 'public', 'uploads')));

  // Attach verified session from Cookie or Authorization Bearer token
  app.use(attachSession);
  app.use('/api', verifyCsrfForCookieMutation);

  // Lazy-initialize MongoDB & seeded storefront state for API & SEO endpoints (serverless-safe)
  app.use(['/api', '/sitemap.xml', '/robots.txt'], async (_req, _res, next) => {
    try {
      await ensureStoreInitialized();
      next();
    } catch (err) {
      next(err);
    }
  });

  // Admin Business Intelligence Insights endpoint (protected by requireAdmin)
  app.post('/api/ai-insights', requireAdmin, async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({ error: 'GEMINI_API_KEY is not configured in Environment Secrets.' });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const { data } = req.body || {};
      const prompt = `
You are the retail strategist for Pak-Tajarat, a single-vendor Pakistani e-commerce store.
Analyze the following store metrics and return concise JSON forecasting & inventory insights:
- Total Products: ${data?.totalProducts ?? 0}
- Total Orders: ${data?.totalOrders ?? 0}
- Total Revenue: Rs. ${data?.totalRevenue ?? 0}
- Average Order Value: Rs. ${data?.aov ?? 0}
- Cancelled Orders: ${data?.cancelledOrders ?? 0}
- Low Stock Count: ${data?.lowStockCount ?? 0}
- Category Distribution: ${JSON.stringify(data?.categories || {})}

Respond ONLY with JSON matching:
{
  "revenueForecast": { "nextMonthEstimate": number, "trendType": "upward" | "stable" | "downward", "confidenceScore": number, "narrative": string },
  "topOpportunities": string[],
  "inventoryReplenishment": { "warnings": string[], "suggestion": string },
  "marketingStrategy": string[]
}
`;
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });
      const text = response.text;
      if (!text) throw new Error('No insights returned.');
      res.json(JSON.parse(text));
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to generate insights.' });
    }
  });

  // Core e-commerce, admin & isolated developer API routes
  app.use('/api/dev', createDevRouter());
  app.use('/api', createApiRouter());

  // Dynamic SEO Sitemap & Robots
  app.get('/sitemap.xml', async (req, res) => {
    try {
      const origin =
        process.env.APP_URL?.trim() ||
        process.env.VITE_SITE_URL?.trim() ||
        `${req.protocol}://${req.get('host')}`;
      const xml = await renderSitemapXml(origin);
      res.header('Content-Type', 'application/xml').send(xml);
    } catch {
      res.status(500).send('');
    }
  });

  app.get('/robots.txt', (req, res) => {
    const origin =
      process.env.APP_URL?.trim() ||
      process.env.VITE_SITE_URL?.trim() ||
      `${req.protocol}://${req.get('host')}`;
    res
      .header('Content-Type', 'text/plain')
      .send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${origin.replace(/\/$/, '')}/sitemap.xml\n`);
  });

  app.use(expressErrorCaptureMiddleware);

  return app;
}
