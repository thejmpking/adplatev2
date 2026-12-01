import { Router } from 'express';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../../../src/db/index.ts';
import { playbackLogs, playerStatus, tickerMessages } from '../../../../src/db/schema.ts';
import { issuePlayerToken, requirePlayerAuth } from '../../middleware/auth.ts';
import { validateBody } from '../../middleware/validate.ts';
import { loadPlaylistWithItems } from '../playlists/playlists.routes.ts';
import { getOrCreateGlobalSettings } from '../settings/settings.routes.ts';

export const playerRouter = Router();

const heartbeatSchema = z.object({
  status: z.enum(['online', 'idle', 'offline']).optional().default('online'),
  currentAdvertisementId: z.number().int().positive().nullable().optional(),
  currentPlaylistRevision: z.number().int().nonnegative().optional().default(1),
  resolution: z.string().max(40).optional().default('1920x1080'),
});

const playbackLogSchema = z.object({
  advertisementId: z.number().int().positive().nullable().optional(),
  advertisementName: z.string().trim().min(1).max(160),
  eventType: z.enum(['play_start', 'play_complete', 'sync', 'error']),
  details: z.string().max(500).optional().default(''),
  durationPlayed: z.number().int().nonnegative().nullable().optional(),
});

// Public endpoint to obtain a scoped read/telemetry-only player session token for the TV screen
playerRouter.post('/session', (_req, res) => {
  const token = issuePlayerToken('primary-tv-screen');
  return res.json({
    success: true,
    data: {
      playerToken: token,
      playerKey: 'primary-tv-screen',
      scope: 'tv-display',
    },
  });
});

playerRouter.use(requirePlayerAuth);

playerRouter.get('/config', async (_req, res) => {
  try {
    const [settings, messages, playlist] = await Promise.all([
      getOrCreateGlobalSettings(),
      db
        .select()
        .from(tickerMessages)
        .where(eq(tickerMessages.isEnabled, true))
        .orderBy(asc(tickerMessages.sortOrder), asc(tickerMessages.id)),
      loadPlaylistWithItems(true),
    ]);

    return res.json({
      success: true,
      data: {
        settings,
        tickerMessages: messages,
        revision: playlist.revision,
        publishedAt: playlist.publishedAt,
      },
    });
  } catch (err) {
    console.error('Failed to fetch player config:', err);
    return res.status(500).json({ success: false, error: 'Failed to load player configuration' });
  }
});

playerRouter.get('/playlist', async (_req, res) => {
  try {
    const playlist = await loadPlaylistWithItems(true);
    return res.json({
      success: true,
      data: playlist,
    });
  } catch (err) {
    console.error('Failed to fetch player playlist:', err);
    return res.status(500).json({ success: false, error: 'Failed to load player playlist' });
  }
});

playerRouter.get('/updates', async (req, res) => {
  try {
    const clientRev = Number(req.query.revision ?? 0);
    const playlist = await loadPlaylistWithItems(true);
    const hasUpdate = playlist.revision !== clientRev;

    return res.json({
      success: true,
      data: {
        hasUpdate,
        latestRevision: playlist.revision,
        publishedAt: playlist.publishedAt,
      },
    });
  } catch (err) {
    console.error('Failed to check updates:', err);
    return res.status(500).json({ success: false, error: 'Failed to check playlist updates' });
  }
});

playerRouter.post('/heartbeat', validateBody(heartbeatSchema), async (req, res) => {
  try {
    const now = new Date();
    const updated = await db
      .insert(playerStatus)
      .values({
        playerKey: 'primary-tv-screen',
        status: req.body.status,
        currentAdvertisementId: req.body.currentAdvertisementId ?? null,
        currentPlaylistRevision: req.body.currentPlaylistRevision,
        resolution: req.body.resolution,
        lastSyncAt: now,
        lastHeartbeatAt: now,
      })
      .onConflictDoUpdate({
        target: playerStatus.playerKey,
        set: {
          status: req.body.status,
          currentAdvertisementId: req.body.currentAdvertisementId ?? null,
          currentPlaylistRevision: req.body.currentPlaylistRevision,
          resolution: req.body.resolution,
          lastSyncAt: now,
          lastHeartbeatAt: now,
        },
      })
      .returning();

    return res.json({ success: true, data: updated[0] });
  } catch (err) {
    console.error('Player heartbeat failed:', err);
    return res.status(500).json({ success: false, error: 'Heartbeat failed' });
  }
});

playerRouter.post('/playback-log', validateBody(playbackLogSchema), async (req, res) => {
  try {
    const inserted = await db
      .insert(playbackLogs)
      .values({
        advertisementId: req.body.advertisementId ?? null,
        advertisementName: req.body.advertisementName,
        eventType: req.body.eventType,
        details: req.body.details ?? '',
        durationPlayed: req.body.durationPlayed ?? null,
      })
      .returning();

    return res.status(201).json({ success: true, data: inserted[0] });
  } catch (err) {
    console.error('Playback log write failed:', err);
    return res.status(500).json({ success: false, error: 'Failed to record playback event' });
  }
});
