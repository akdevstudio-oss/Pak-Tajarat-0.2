import 'dotenv/config';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createExpressApp, ensureStoreInitialized } from './server/app';

async function startServer() {
  const app = createExpressApp();
  const PORT = 3000;

  await ensureStoreInitialized();

  // Vite dev middleware or production static build
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    // Prevent Vite 6 client from opening a fallback HMR WebSocket on port 24678 when HMR is disabled
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (result?.code) {
          const safeCode = result.code
            .replace(/transport\.connect\(createHMRHandler\(handleMessage\)\);/g, 'void createHMRHandler;')
            .replace(/await\s+wsTransport\.connect\(handlers\);/g, 'return;')
            .replace(/throw new Error\("send was called before connect"\);/g, 'return;');
          res.type('application/javascript').send(safeCode);
          return;
        }
      } catch {
        // Fallback to default vite middleware if transform fails
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Pak-Tajarat server running on http://localhost:${PORT}`);
  });
}

startServer();
