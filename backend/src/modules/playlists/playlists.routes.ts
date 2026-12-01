import { Router } from 'express';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../../../src/db/index.ts';
import {
  advertisementColors,
  advertisementFeatures,
  advertisements,
  brands,
  playbackLogs,
  playlistItems,
  playlists,
} from '../../../../src/db/schema.ts';
import { requireAdmin, requireAuth } from '../../middleware/auth.ts';
import { validateBody } from '../../middleware/validate.ts';

export const playlistsRouter = Router();

const updatePlaylistSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  items: z.array(
    z.object({
      advertisementId: z.number().int().positive(),
      isEnabled: z.boolean().default(true),
      durationOverride: z.number().int().min(4).max(120).nullable().optional(),
    })
  ),
});

export async function getOrCreateActivePlaylist() {
  const existing = await db.select().from(playlists).where(eq(playlists.isActive, true)).limit(1);
  if (existing[0]) return existing[0];

  const created = await db
    .insert(playlists)
    .values({
      name: 'Showroom Main Screen Loop',
      isActive: true,
      revision: 1,
    })
    .returning();
  return created[0];
}

export async function loadPlaylistWithItems(onlyPublishedAndEnabled = false) {
  const playlist = await getOrCreateActivePlaylist();

  const itemRows = await db
    .select({
      item: playlistItems,
      ad: advertisements,
      brand: brands,
    })
    .from(playlistItems)
    .innerJoin(advertisements, eq(playlistItems.advertisementId, advertisements.id))
    .innerJoin(brands, eq(advertisements.brandId, brands.id))
    .where(
      onlyPublishedAndEnabled
        ? and(
            eq(playlistItems.playlistId, playlist.id),
            eq(playlistItems.isEnabled, true),
            eq(advertisements.status, 'published'),
            isNull(advertisements.deletedAt)
          )
        : and(eq(playlistItems.playlistId, playlist.id), isNull(advertisements.deletedAt))
    )
    .orderBy(asc(playlistItems.sortOrder));

  const [allFeatures, allColors] = await Promise.all([
    db.select().from(advertisementFeatures).orderBy(asc(advertisementFeatures.sortOrder)),
    db.select().from(advertisementColors).orderBy(asc(advertisementColors.sortOrder)),
  ]);

  const featuresByAd = new Map<number, typeof allFeatures>();
  for (const f of allFeatures) {
    const list = featuresByAd.get(f.advertisementId) ?? [];
    list.push(f);
    featuresByAd.set(f.advertisementId, list);
  }

  const colorsByAd = new Map<number, typeof allColors>();
  for (const c of allColors) {
    const list = colorsByAd.get(c.advertisementId) ?? [];
    list.push(c);
    colorsByAd.set(c.advertisementId, list);
  }

  return {
    ...playlist,
    items: itemRows.map(({ item, ad, brand }) => ({
      ...item,
      advertisement: {
        ...ad,
        brand,
        features: featuresByAd.get(ad.id) ?? [],
        colors: colorsByAd.get(ad.id) ?? [],
      },
    })),
  };
}

playlistsRouter.use(requireAuth, requireAdmin);

playlistsRouter.get('/', async (_req, res) => {
  try {
    const data = await loadPlaylistWithItems(false);
    return res.json({ success: true, data });
  } catch (err) {
    console.error('Failed to load playlist:', err);
    return res.status(500).json({ success: false, error: 'Failed to load playlist' });
  }
});

playlistsRouter.get('/active', async (_req, res) => {
  try {
    const data = await loadPlaylistWithItems(true);
    return res.json({ success: true, data });
  } catch (err) {
    console.error('Failed to load active playlist:', err);
    return res.status(500).json({ success: false, error: 'Failed to load active playlist' });
  }
});

playlistsRouter.put('/', validateBody(updatePlaylistSchema), async (req, res) => {
  try {
    const playlist = await getOrCreateActivePlaylist();

    await db.transaction(async (tx) => {
      if (req.body.name) {
        await tx
          .update(playlists)
          .set({ name: req.body.name, updatedAt: new Date() })
          .where(eq(playlists.id, playlist.id));
      }

      await tx.delete(playlistItems).where(eq(playlistItems.playlistId, playlist.id));

      if (req.body.items.length > 0) {
        await tx.insert(playlistItems).values(
          req.body.items.map(
            (
              item: { advertisementId: number; isEnabled: boolean; durationOverride?: number | null },
              idx: number
            ) => ({
              playlistId: playlist.id,
              advertisementId: item.advertisementId,
              sortOrder: idx,
              isEnabled: item.isEnabled,
              durationOverride: item.durationOverride ?? null,
            })
          )
        );
      }

      await tx.insert(playbackLogs).values({
        advertisementName: req.body.name ?? playlist.name,
        eventType: 'admin_action',
        details: `Updated playlist sequence (${req.body.items.length} items)`,
      });
    });

    const data = await loadPlaylistWithItems(false);
    return res.json({ success: true, data });
  } catch (err) {
    console.error('Failed to update playlist:', err);
    return res.status(500).json({ success: false, error: 'Failed to update playlist' });
  }
});

playlistsRouter.post('/publish', async (_req, res) => {
  try {
    const playlist = await getOrCreateActivePlaylist();
    const updated = await db
      .update(playlists)
      .set({
        revision: sql`${playlists.revision} + 1`,
        publishedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(playlists.id, playlist.id))
      .returning();

    await db.insert(playbackLogs).values({
      advertisementName: updated[0].name,
      eventType: 'publish',
      details: `Published playlist revision #${updated[0].revision}`,
    });

    const data = await loadPlaylistWithItems(false);
    return res.json({ success: true, data });
  } catch (err) {
    console.error('Failed to publish playlist:', err);
    return res.status(500).json({ success: false, error: 'Failed to publish playlist' });
  }
});
