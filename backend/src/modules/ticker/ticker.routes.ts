import { Router } from 'express';
import { asc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../../../src/db/index.ts';
import { playbackLogs, playlists, tickerMessages } from '../../../../src/db/schema.ts';
import { requireAdmin, requireAuth } from '../../middleware/auth.ts';
import { validateBody } from '../../middleware/validate.ts';

export const tickerRouter = Router();

const createTickerSchema = z.object({
  text: z.string().trim().min(1, 'Ticker message is required').max(220),
  isEnabled: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(0).optional(),
});

const updateTickerSchema = z.object({
  text: z.string().trim().min(1).max(220).optional(),
  isEnabled: z.boolean().optional(),
  sortOrder: z.number().int().min(0).optional(),
});

async function bumpRevision() {
  await db
    .update(playlists)
    .set({ revision: sql`${playlists.revision} + 1`, updatedAt: new Date() })
    .where(eq(playlists.isActive, true));
}

tickerRouter.use(requireAuth, requireAdmin);

tickerRouter.get('/', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(tickerMessages)
      .orderBy(asc(tickerMessages.sortOrder), asc(tickerMessages.id));
    return res.json({ success: true, data: rows });
  } catch (err) {
    console.error('Failed to load ticker messages:', err);
    return res.status(500).json({ success: false, error: 'Failed to load ticker messages' });
  }
});

tickerRouter.post('/', validateBody(createTickerSchema), async (req, res) => {
  try {
    const existing = await db.select().from(tickerMessages);
    const nextOrder = req.body.sortOrder ?? existing.length;

    const inserted = await db
      .insert(tickerMessages)
      .values({
        text: req.body.text,
        isEnabled: req.body.isEnabled ?? true,
        sortOrder: nextOrder,
      })
      .returning();

    await bumpRevision();
    await db.insert(playbackLogs).values({
      advertisementName: 'Promotional Ticker',
      eventType: 'admin_action',
      details: `Added ticker message: "${inserted[0].text}"`,
    });

    return res.status(201).json({ success: true, data: inserted[0] });
  } catch (err) {
    console.error('Failed to add ticker message:', err);
    return res.status(500).json({ success: false, error: 'Failed to add ticker message' });
  }
});

tickerRouter.put('/:id', validateBody(updateTickerSchema), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, error: 'Invalid ticker message ID' });
  }
  try {
    const updated = await db
      .update(tickerMessages)
      .set({
        ...(req.body.text !== undefined ? { text: req.body.text } : {}),
        ...(req.body.isEnabled !== undefined ? { isEnabled: req.body.isEnabled } : {}),
        ...(req.body.sortOrder !== undefined ? { sortOrder: req.body.sortOrder } : {}),
        updatedAt: new Date(),
      })
      .where(eq(tickerMessages.id, id))
      .returning();

    if (!updated[0]) {
      return res.status(404).json({ success: false, error: 'Ticker message not found' });
    }

    await bumpRevision();
    return res.json({ success: true, data: updated[0] });
  } catch (err) {
    console.error('Failed to update ticker message:', err);
    return res.status(500).json({ success: false, error: 'Failed to update ticker message' });
  }
});

tickerRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ success: false, error: 'Invalid ticker message ID' });
  }
  try {
    const deleted = await db
      .delete(tickerMessages)
      .where(eq(tickerMessages.id, id))
      .returning();

    if (!deleted[0]) {
      return res.status(404).json({ success: false, error: 'Ticker message not found' });
    }

    await bumpRevision();
    return res.json({ success: true, data: { id } });
  } catch (err) {
    console.error('Failed to delete ticker message:', err);
    return res.status(500).json({ success: false, error: 'Failed to delete ticker message' });
  }
});
