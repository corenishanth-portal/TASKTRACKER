import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { initDatabase } from './server/db.ts';
import { createApiRouter } from './server/routes.ts';

dotenv.config({ path: '.env.local' });
dotenv.config();

const isProd = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '0.0.0.0';

function getLanAddress(): string | null {
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === 'IPv4' && !info.internal) {
        return info.address;
      }
    }
  }
  return null;
}

async function startServer() {
  const dbStatus = await initDatabase();
  if (dbStatus.ok) {
    console.log('[db] Connected to PostgreSQL and verified schema + Super Admin seed.');
  } else {
    console.warn(`[db] PostgreSQL not connected yet: ${dbStatus.error}`);
  }

  const app = express();
  app.use(express.json());
  app.use('/api', createApiRouter());

  const httpServer = http.createServer(app);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: process.env.DISABLE_HMR !== 'true' ? { server: httpServer } : false,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(port, host, () => {
    const lanIp = getLanAddress();
    console.log(`\n  Task Tracker server ready (${isProd ? 'production' : 'development'})`);
    console.log(`  ➜  Local:   http://localhost:${port}/`);
    if (lanIp) {
      console.log(`  ➜  Network: http://${lanIp}:${port}/`);
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
