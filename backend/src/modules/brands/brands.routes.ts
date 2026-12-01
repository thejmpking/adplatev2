import { Router } from 'express';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../../../src/db/index.ts';
import { advertisements, brands, playbackLogs } from '../../../../src/db/schema.ts';
import { requireAdmin, requireAuth } from '../../middleware/auth.ts';
import { validateBody } from '../../middleware/validate.ts';

export const brandsRouter = Router();

const brandSchema = z.object({
  name: z.string().trim().min(1, 'Brand name is required').max(100),
  logoUrl: z.string().trim().min(1, 'Brand logo is required').max(500),
  description: z.string().trim().max(500).optional().default(''),
  status: z.enum(['active', 'inactive']).optional().default('active'),
});

brandsRouter.use(requireAuth, requireAdmin);

brandsRouter.get('/', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(brands)
      .where(isNull(brands.deletedAt))
      .orderBy(desc(brands.createdAt));
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Failed to list brands:', err);
    return res.status(500).json({ success: false, error: 'Failed to load brands' });
  }
});

brandsRouter.get('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, error: 'Invalid brand ID' });
  }
  try {
    const row = await db
      .select()
      .from(brands)
      .where(and(eq(brands.id, id), isNull(brands.deletedAt)))
      .limit(1);
    if (!row[0]) {
      return res.status(404).json({ success: false, error: 'Brand not found' });
    }
    return res.json({ success: true, data: row[0] });
  } catch (err) {
    console.error('Failed to get brand:', err);
    return res.status(500).json({ success: false, error: 'Failed to load brand' });
  }
});

brandsRouter.post('/', validateBody(brandSchema), async (req, res) => {
  try {
    const inserted = await db
      .insert(brands)
      .values({
        name: req.body.name,
        logoUrl: req.body.logoUrl,
        description: req.body.description ?? '',
        status: req.body.status ?? 'active',
      })
      .returning();

    await db.insert(playbackLogs).values({
      advertisementName: inserted[0].name,
      eventType: 'admin_action',
      details: `Created brand "${inserted[0].name}"`,
    });

    return res.status(201).json({ success: true, data: inserted[0] });
  } catch (err) {
    console.error('Failed to create brand:', err);
    return res.status(500).json({ success: false, error: 'Failed to create brand' });
  }
});

brandsRouter.put('/:id', validateBody(brandSchema), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, error: 'Invalid brand ID' });
  }
  try {
    const updated = await db
      .update(brands)
      .set({
        name: req.body.name,
        logoUrl: req.body.logoUrl,
        description: req.body.description ?? '',
        status: req.body.status ?? 'active',
        updatedAt: new Date(),
      })
      .where(and(eq(brands.id, id), isNull(brands.deletedAt)))
      .returning();

    if (!updated[0]) {
      return res.status(404).json({ success: false, error: 'Brand not found' });
    }

    await db.insert(playbackLogs).values({
      advertisementName: updated[0].name,
      eventType: 'admin_action',
      details: `Updated brand "${updated[0].name}"`,
    });

    return res.json({ success: true, data: updated[0] });
  } catch (err) {
    console.error('Failed to update brand:', err);
    return res.status(500).json({ success: false, error: 'Failed to update brand' });
  }
});

brandsRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, error: 'Invalid brand ID' });
  }
  try {
    const linkedAds = await db
      .select({ id: advertisements.id })
      .from(advertisements)
      .where(and(eq(advertisements.brandId, id), isNull(advertisements.deletedAt)))
      .limit(1);

    if (linkedAds[0]) {
      return res.status(409).json({
        success: false,
        error: 'Cannot delete brand while active advertisements reference it.',
      });
    }

    const updated = await db
      .update(brands)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(and(eq(brands.id, id), isNull(brands.deletedAt)))
      .returning();

    if (!updated[0]) {
      return res.status(404).json({ success: false, error: 'Brand not found' });
    }

    await db.insert(playbackLogs).values({
      advertisementName: updated[0].name,
      eventType: 'admin_action',
      details: `Archived brand "${updated[0].name}"`,
    });

    return res.json({ success: true, data: { id } });
  } catch (err) {
    console.error('Failed to delete brand:', err);
    return res.status(500).json({ success: false, error: 'Failed to delete brand' });
  }
});
