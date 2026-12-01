import { Router } from 'express';
import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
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

export const advertisementsRouter = Router();

const featureInputSchema = z.object({
  text: z.string().trim().min(1).max(120),
  icon: z.string().trim().max(40).optional().default('check'),
  sortOrder: z.number().int().min(0).optional(),
});

const colorInputSchema = z.object({
  colorName: z.string().trim().min(1).max(60),
  hexValue: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'HEX color must be #RRGGBB'),
  colorImageUrl: z.string().trim().max(500).nullable().optional(),
  sortOrder: z.number().int().min(0).optional(),
});

const advertisementSchema = z
  .object({
    internalName: z.string().trim().min(1, 'Internal name is required').max(120),
    productName: z.string().trim().min(1, 'Product name is required').max(140),
    brandId: z.number().int().positive('Brand is required'),
    productImageUrl: z.string().trim().min(1, 'Product image is required').max(500),
    additionalImages: z.array(z.string().trim().max(500)).max(6).optional().default([]),
    imagePosition: z.enum(['left', 'right', 'center']).optional().default('left'),
    imageScale: z.number().int().min(60).max(140).optional().default(100),
    backgroundColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().default('#F8FAFC'),
    accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().default('#0F766E'),
    template: z.enum(['classic', 'modern', 'banner']).optional().default('classic'),
    animationPreset: z
      .enum(['smooth_fade', 'slide_reveal', 'zoom_focus', 'premium_motion', 'minimal_motion'])
      .optional()
      .default('premium_motion'),
    durationSeconds: z.number().int().min(4).max(120).optional().default(12),
    status: z.enum(['draft', 'published', 'archived']).optional().default('draft'),
    currency: z.string().trim().min(1).max(10).optional().default('AED'),
    regularPrice: z.number().nonnegative().nullable().optional(),
    offerPrice: z.number().nonnegative().nullable().optional(),
    discountLabel: z.string().trim().max(40).nullable().optional(),
    features: z.array(featureInputSchema).max(8).optional().default([]),
    colors: z.array(colorInputSchema).max(10).optional().default([]),
  })
  .refine(
    (data) => {
      if (
        data.regularPrice !== null &&
        data.regularPrice !== undefined &&
        data.offerPrice !== null &&
        data.offerPrice !== undefined
      ) {
        return data.offerPrice <= data.regularPrice;
      }
      return true;
    },
    {
      message: 'Offer price cannot exceed regular price when both are provided',
      path: ['offerPrice'],
    }
  );

async function bumpActivePlaylistRevision() {
  await db
    .update(playlists)
    .set({
      revision: sql`${playlists.revision} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(playlists.isActive, true));
}

export async function loadFullAdvertisement(id: number) {
  const rows = await db
    .select({
      ad: advertisements,
      brand: brands,
    })
    .from(advertisements)
    .innerJoin(brands, eq(advertisements.brandId, brands.id))
    .where(and(eq(advertisements.id, id), isNull(advertisements.deletedAt)))
    .limit(1);

  if (!rows[0]) return null;

  const [features, colors] = await Promise.all([
    db
      .select()
      .from(advertisementFeatures)
      .where(eq(advertisementFeatures.advertisementId, id))
      .orderBy(asc(advertisementFeatures.sortOrder)),
    db
      .select()
      .from(advertisementColors)
      .where(eq(advertisementColors.advertisementId, id))
      .orderBy(asc(advertisementColors.sortOrder)),
  ]);

  return {
    ...rows[0].ad,
    brand: rows[0].brand,
    features,
    colors,
  };
}

advertisementsRouter.use(requireAuth, requireAdmin);

advertisementsRouter.get('/', async (_req, res) => {
  try {
    const adRows = await db
      .select({
        ad: advertisements,
        brand: brands,
      })
      .from(advertisements)
      .innerJoin(brands, eq(advertisements.brandId, brands.id))
      .where(isNull(advertisements.deletedAt))
      .orderBy(desc(advertisements.updatedAt));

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

    const data = adRows.map(({ ad, brand }) => ({
      ...ad,
      brand,
      features: featuresByAd.get(ad.id) ?? [],
      colors: colorsByAd.get(ad.id) ?? [],
    }));

    return res.json({ success: true, data });
  } catch (err) {
    console.error('Failed to list advertisements:', err);
    return res.status(500).json({ success: false, error: 'Failed to load advertisements' });
  }
});

advertisementsRouter.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, error: 'Invalid advertisement ID' });
  }
  try {
    const full = await loadFullAdvertisement(id);
    if (!full) {
      return res.status(404).json({ success: false, error: 'Advertisement not found' });
    }
    return res.json({ success: true, data: full });
  } catch (err) {
    console.error('Failed to get advertisement:', err);
    return res.status(500).json({ success: false, error: 'Failed to load advertisement' });
  }
});

advertisementsRouter.post('/', validateBody(advertisementSchema), async (req, res) => {
  try {
    const brandRow = await db
      .select()
      .from(brands)
      .where(and(eq(brands.id, req.body.brandId), isNull(brands.deletedAt)))
      .limit(1);

    if (!brandRow[0]) {
      return res.status(400).json({ success: false, error: 'Selected brand does not exist' });
    }

    const createdId = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(advertisements)
        .values({
          internalName: req.body.internalName,
          productName: req.body.productName,
          brandId: req.body.brandId,
          productImageUrl: req.body.productImageUrl,
          additionalImages: req.body.additionalImages ?? [],
          imagePosition: req.body.imagePosition,
          imageScale: req.body.imageScale,
          backgroundColor: req.body.backgroundColor,
          accentColor: req.body.accentColor,
          template: req.body.template,
          animationPreset: req.body.animationPreset,
          durationSeconds: req.body.durationSeconds,
          status: req.body.status,
          currency: req.body.currency,
          regularPrice: req.body.regularPrice ?? null,
          offerPrice: req.body.offerPrice ?? null,
          discountLabel: req.body.discountLabel || null,
        })
        .returning({ id: advertisements.id });

      const adId = inserted[0].id;

      if (req.body.features?.length) {
        await tx.insert(advertisementFeatures).values(
          req.body.features.map((f: z.infer<typeof featureInputSchema>, idx: number) => ({
            advertisementId: adId,
            text: f.text,
            icon: f.icon ?? 'check',
            sortOrder: f.sortOrder ?? idx,
          }))
        );
      }

      if (req.body.colors?.length) {
        await tx.insert(advertisementColors).values(
          req.body.colors.map((c: z.infer<typeof colorInputSchema>, idx: number) => ({
            advertisementId: adId,
            colorName: c.colorName,
            hexValue: c.hexValue,
            colorImageUrl: c.colorImageUrl || null,
            sortOrder: c.sortOrder ?? idx,
          }))
        );
      }

      await tx.insert(playbackLogs).values({
        advertisementId: adId,
        advertisementName: req.body.internalName,
        eventType: 'admin_action',
        details: `Created advertisement "${req.body.internalName}"`,
      });

      return adId;
    });

    const full = await loadFullAdvertisement(createdId);
    return res.status(201).json({ success: true, data: full });
  } catch (err) {
    console.error('Failed to create advertisement:', err);
    return res.status(500).json({ success: false, error: 'Failed to create advertisement' });
  }
});

advertisementsRouter.put('/:id', validateBody(advertisementSchema), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, error: 'Invalid advertisement ID' });
  }
  try {
    const existing = await db
      .select()
      .from(advertisements)
      .where(and(eq(advertisements.id, id), isNull(advertisements.deletedAt)))
      .limit(1);

    if (!existing[0]) {
      return res.status(404).json({ success: false, error: 'Advertisement not found' });
    }

    await db.transaction(async (tx) => {
      await tx
        .update(advertisements)
        .set({
          internalName: req.body.internalName,
          productName: req.body.productName,
          brandId: req.body.brandId,
          productImageUrl: req.body.productImageUrl,
          additionalImages: req.body.additionalImages ?? [],
          imagePosition: req.body.imagePosition,
          imageScale: req.body.imageScale,
          backgroundColor: req.body.backgroundColor,
          accentColor: req.body.accentColor,
          template: req.body.template,
          animationPreset: req.body.animationPreset,
          durationSeconds: req.body.durationSeconds,
          status: req.body.status,
          currency: req.body.currency,
          regularPrice: req.body.regularPrice ?? null,
          offerPrice: req.body.offerPrice ?? null,
          discountLabel: req.body.discountLabel || null,
          updatedAt: new Date(),
        })
        .where(eq(advertisements.id, id));

      await tx.delete(advertisementFeatures).where(eq(advertisementFeatures.advertisementId, id));
      if (req.body.features?.length) {
        await tx.insert(advertisementFeatures).values(
          req.body.features.map((f: z.infer<typeof featureInputSchema>, idx: number) => ({
            advertisementId: id,
            text: f.text,
            icon: f.icon ?? 'check',
            sortOrder: f.sortOrder ?? idx,
          }))
        );
      }

      await tx.delete(advertisementColors).where(eq(advertisementColors.advertisementId, id));
      if (req.body.colors?.length) {
        await tx.insert(advertisementColors).values(
          req.body.colors.map((c: z.infer<typeof colorInputSchema>, idx: number) => ({
            advertisementId: id,
            colorName: c.colorName,
            hexValue: c.hexValue,
            colorImageUrl: c.colorImageUrl || null,
            sortOrder: c.sortOrder ?? idx,
          }))
        );
      }

      await tx.insert(playbackLogs).values({
        advertisementId: id,
        advertisementName: req.body.internalName,
        eventType: 'admin_action',
        details: `Updated advertisement "${req.body.internalName}"`,
      });
    });

    await bumpActivePlaylistRevision();
    const full = await loadFullAdvertisement(id);
    return res.json({ success: true, data: full });
  } catch (err) {
    console.error('Failed to update advertisement:', err);
    return res.status(500).json({ success: false, error: 'Failed to update advertisement' });
  }
});

advertisementsRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, error: 'Invalid advertisement ID' });
  }
  try {
    const updated = await db
      .update(advertisements)
      .set({ deletedAt: new Date(), status: 'archived', updatedAt: new Date() })
      .where(and(eq(advertisements.id, id), isNull(advertisements.deletedAt)))
      .returning();

    if (!updated[0]) {
      return res.status(404).json({ success: false, error: 'Advertisement not found' });
    }

    await db.delete(playlistItems).where(eq(playlistItems.advertisementId, id));
    await bumpActivePlaylistRevision();

    await db.insert(playbackLogs).values({
      advertisementId: id,
      advertisementName: updated[0].internalName,
      eventType: 'admin_action',
      details: `Deleted advertisement "${updated[0].internalName}"`,
    });

    return res.json({ success: true, data: { id } });
  } catch (err) {
    console.error('Failed to delete advertisement:', err);
    return res.status(500).json({ success: false, error: 'Failed to delete advertisement' });
  }
});

advertisementsRouter.post('/:id/publish', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, error: 'Invalid advertisement ID' });
  }
  try {
    const updated = await db
      .update(advertisements)
      .set({ status: 'published', updatedAt: new Date() })
      .where(and(eq(advertisements.id, id), isNull(advertisements.deletedAt)))
      .returning();

    if (!updated[0]) {
      return res.status(404).json({ success: false, error: 'Advertisement not found' });
    }

    await bumpActivePlaylistRevision();
    await db.insert(playbackLogs).values({
      advertisementId: id,
      advertisementName: updated[0].internalName,
      eventType: 'publish',
      details: `Published advertisement "${updated[0].internalName}"`,
    });

    const full = await loadFullAdvertisement(id);
    return res.json({ success: true, data: full });
  } catch (err) {
    console.error('Failed to publish advertisement:', err);
    return res.status(500).json({ success: false, error: 'Failed to publish advertisement' });
  }
});

advertisementsRouter.post('/:id/unpublish', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, error: 'Invalid advertisement ID' });
  }
  try {
    const updated = await db
      .update(advertisements)
      .set({ status: 'draft', updatedAt: new Date() })
      .where(and(eq(advertisements.id, id), isNull(advertisements.deletedAt)))
      .returning();

    if (!updated[0]) {
      return res.status(404).json({ success: false, error: 'Advertisement not found' });
    }

    await bumpActivePlaylistRevision();
    await db.insert(playbackLogs).values({
      advertisementId: id,
      advertisementName: updated[0].internalName,
      eventType: 'admin_action',
      details: `Unpublished advertisement "${updated[0].internalName}" to draft`,
    });

    const full = await loadFullAdvertisement(id);
    return res.json({ success: true, data: full });
  } catch (err) {
    console.error('Failed to unpublish advertisement:', err);
    return res.status(500).json({ success: false, error: 'Failed to unpublish advertisement' });
  }
});

advertisementsRouter.post('/:id/duplicate', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, error: 'Invalid advertisement ID' });
  }
  try {
    const source = await loadFullAdvertisement(id);
    if (!source) {
      return res.status(404).json({ success: false, error: 'Advertisement not found' });
    }

    const duplicatedId = await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(advertisements)
        .values({
          internalName: `Copy of ${source.internalName}`,
          productName: source.productName,
          brandId: source.brandId,
          productImageUrl: source.productImageUrl,
          additionalImages: source.additionalImages,
          imagePosition: source.imagePosition,
          imageScale: source.imageScale,
          backgroundColor: source.backgroundColor,
          accentColor: source.accentColor,
          template: source.template,
          animationPreset: source.animationPreset,
          durationSeconds: source.durationSeconds,
          status: 'draft',
          currency: source.currency,
          regularPrice: source.regularPrice,
          offerPrice: source.offerPrice,
          discountLabel: source.discountLabel,
        })
        .returning({ id: advertisements.id });

      const newId = inserted[0].id;

      if (source.features.length) {
        await tx.insert(advertisementFeatures).values(
          source.features.map((f, idx) => ({
            advertisementId: newId,
            text: f.text,
            icon: f.icon,
            sortOrder: idx,
          }))
        );
      }

      if (source.colors.length) {
        await tx.insert(advertisementColors).values(
          source.colors.map((c, idx) => ({
            advertisementId: newId,
            colorName: c.colorName,
            hexValue: c.hexValue,
            colorImageUrl: c.colorImageUrl,
            sortOrder: idx,
          }))
        );
      }

      await tx.insert(playbackLogs).values({
        advertisementId: newId,
        advertisementName: `Copy of ${source.internalName}`,
        eventType: 'admin_action',
        details: `Duplicated from "${source.internalName}"`,
      });

      return newId;
    });

    const full = await loadFullAdvertisement(duplicatedId);
    return res.status(201).json({ success: true, data: full });
  } catch (err) {
    console.error('Failed to duplicate advertisement:', err);
    return res.status(500).json({ success: false, error: 'Failed to duplicate advertisement' });
  }
});
