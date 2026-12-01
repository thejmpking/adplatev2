import 'dotenv/config';
import fs from 'fs';
import http from 'http';
import path from 'path';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { authRouter } from './backend/src/modules/auth/auth.routes.ts';
import { advertisementsRouter } from './backend/src/modules/advertisements/advertisements.routes.ts';
import { brandsRouter } from './backend/src/modules/brands/brands.routes.ts';
import { dashboardRouter } from './backend/src/modules/dashboard/dashboard.routes.ts';
import { mediaRouter } from './backend/src/modules/media/media.routes.ts';
import { playerRouter } from './backend/src/modules/player/player.routes.ts';
import { playlistsRouter } from './backend/src/modules/playlists/playlists.routes.ts';
import { settingsRouter } from './backend/src/modules/settings/settings.routes.ts';
import { tickerRouter } from './backend/src/modules/ticker/ticker.routes.ts';
import { databaseProvider } from './src/db/index.ts';
import { ensureDatabaseSeeded } from './src/db/seed.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      frameguard: false, // Allow AI Studio preview iframe
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const appUrl = process.env.APP_URL;
        if (
          origin.includes('localhost') ||
          origin.includes('127.0.0.1') ||
          origin.endsWith('.run.app') ||
          (appUrl && origin === appUrl)
        ) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));

  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: 'Too many requests, please try again shortly.' },
  });

  app.use('/api/v1', apiLimiter);

  // Static media & asset directories
  const uploadsDir = path.resolve(process.cwd(), 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }
  app.use('/uploads', express.static(uploadsDir, { maxAge: '7d' }));
  app.use('/assets', express.static(path.resolve(process.cwd(), 'public/assets'), { maxAge: '7d' }));
  app.use('/src/assets', express.static(path.resolve(process.cwd(), 'src/assets'), { maxAge: '7d' }));

  // Versioned REST API v1
  app.get('/api/v1/health', (_req, res) => {
    res.json({
      success: true,
      status: 'ok',
      database: databaseProvider,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/brands', brandsRouter);
  app.use('/api/v1/advertisements', advertisementsRouter);
  app.use('/api/v1/playlist', playlistsRouter);
  app.use('/api/v1/settings', settingsRouter);
  app.use('/api/v1/ticker', tickerRouter);
  app.use('/api/v1/media', mediaRouter);
  app.use('/api/v1/player', playerRouter);
  app.use('/api/v1/dashboard', dashboardRouter);

  // Also expose /api/v1/logs alias for Activity Logs module
  app.use('/api/v1', dashboardRouter);

  if (!isProduction) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    if (hmrDisabled) {
      // Serve a WebSocket-free Vite client shim when HMR is disabled
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) { return url; }
export class ErrorOverlay extends HTMLElement {}
`);
      });
    }

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { maxAge: '1d' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  await ensureDatabaseSeeded().catch((err) => {
    console.warn(
      'Database auto-seed skipped (ensure schema is applied via `npm run db:push` or `supabase/schema.sql`):',
      err instanceof Error ? err.message : err
    );
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`TV Ad Manager server listening on http://0.0.0.0:${PORT} (${databaseProvider})`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
