import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { connectMongoDB } from './db';
import { initializeStore } from './store';
import { attachSession, requireAdmin, verifyCsrfForCookieMutation } from './auth';
import { createApiRouter, renderSitemapXml } from './routes';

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
  app.use(cookieParser());
  app.use(express.json({ limit: '4mb' }));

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

  // Core e-commerce & admin API routes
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

  return app;
}
