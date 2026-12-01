import { Router } from 'express';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { db } from '../../../../src/db/index.ts';
import {
  advertisements,
  brands,
  playbackLogs,
  playerStatus,
  playlists,
} from '../../../../src/db/schema.ts';
import { requireAdmin, requireAuth } from '../../middleware/auth.ts';

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth, requireAdmin);

dashboardRouter.get('/stats', async (_req, res) => {
  try {
    const [adCounts, brandCounts, statusRows, activePlaylistRows, recentLogs] = await Promise.all([
      db
        .select({
          status: advertisements.status,
          count: sql<number>`count(*)::int`,
        })
        .from(advertisements)
        .where(isNull(advertisements.deletedAt))
        .groupBy(advertisements.status),
      db
        .select({
          count: sql<number>`count(*)::int`,
        })
        .from(brands)
        .where(isNull(brands.deletedAt)),
      db.select().from(playerStatus).limit(1),
      db.select().from(playlists).where(eq(playlists.isActive, true)).limit(1),
      db.select().from(playbackLogs).orderBy(desc(playbackLogs.createdAt)).limit(10),
    ]);

    let publishedAds = 0;
    let draftAds = 0;
    let totalAds = 0;
    for (const row of adCounts) {
      totalAds += row.count;
      if (row.status === 'published') publishedAds = row.count;
      if (row.status === 'draft') draftAds = row.count;
    }

    const player = statusRows[0] ?? null;
    let currentlyPlayingAd = null;
    if (player?.currentAdvertisementId) {
      const adRow = await db
        .select({
          id: advertisements.id,
          internalName: advertisements.internalName,
          productName: advertisements.productName,
          template: advertisements.template,
          durationSeconds: advertisements.durationSeconds,
          productImageUrl: advertisements.productImageUrl,
        })
        .from(advertisements)
        .where(and(eq(advertisements.id, player.currentAdvertisementId), isNull(advertisements.deletedAt)))
        .limit(1);
      currentlyPlayingAd = adRow[0] ?? null;
    }

    return res.json({
      success: true,
      data: {
        totalAds,
        publishedAds,
        draftAds,
        totalBrands: brandCounts[0]?.count ?? 0,
        playerStatus: player,
        activePlaylist: activePlaylistRows[0] ?? null,
        currentlyPlayingAd,
        recentLogs,
      },
    });
  } catch (err) {
    console.error('Failed to load dashboard stats:', err);
    return res.status(500).json({ success: false, error: 'Failed to load dashboard statistics' });
  }
});

dashboardRouter.get('/logs', async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit ?? 100), 250);
    const eventType = typeof req.query.eventType === 'string' ? req.query.eventType : '';

    const rows = eventType && eventType !== 'all'
      ? await db
          .select()
          .from(playbackLogs)
          .where(eq(playbackLogs.eventType, eventType))
          .orderBy(desc(playbackLogs.createdAt))
          .limit(limit)
      : await db
          .select()
          .from(playbackLogs)
          .orderBy(desc(playbackLogs.createdAt))
          .limit(limit);

    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Failed to load logs:', err);
    return res.status(500).json({ success: false, error: 'Failed to load activity logs' });
  }
});
