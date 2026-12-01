import 'dotenv/config';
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
import { UPLOADS_DIR } from './backend/src/modules/media/media.storage.ts';
import { playerRouter } from './backend/src/modules/player/player.routes.ts';
import { playlistsRouter } from './backend/src/modules/playlists/playlists.routes.ts';
import { settingsRouter } from './backend/src/modules/settings/settings.routes.ts';
import { tickerRouter } from './backend/src/modules/ticker/ticker.routes.ts';
import { databaseProvider } from './src/db/index.ts';

export function createApp() {
  const app = express();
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
  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));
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
  app.use('/api', (_req, res) => {
    res.status(404).json({ success: false, error: 'API route not found' });
  });

  return app;
}
