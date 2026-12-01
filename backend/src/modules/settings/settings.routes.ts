import { Router } from 'express';
import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../../../src/db/index.ts';
import { globalSettings, playbackLogs, playlists } from '../../../../src/db/schema.ts';
import { requireAdmin, requireAuth } from '../../middleware/auth.ts';
import { validateBody } from '../../middleware/validate.ts';

export const settingsRouter = Router();

const settingsSchema = z.object({
  companyName: z.string().trim().min(1).max(100),
  companyLogoUrl: z.string().trim().min(1).max(500),
  logoWidth: z.number().int().min(48).max(400),
  logoVisible: z.boolean(),
  logoPosition: z.enum(['top-right', 'top-left']),
  tickerEnabled: z.boolean(),
  tickerDirection: z.enum(['left', 'right']),
  tickerSpeed: z.number().int().min(20).max(240),
  tickerBgColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  tickerTextColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  tickerFontSize: z.number().int().min(12).max(48),
  tickerSeparator: z.string().min(1).max(12),
  idleTitle: z.string().trim().min(1).max(140),
  idleSubtitle: z.string().trim().min(1).max(200),
});

export async function getOrCreateGlobalSettings() {
  const rows = await db.select().from(globalSettings).limit(1);
  if (rows[0]) return rows[0];
  const created = await db
    .insert(globalSettings)
    .values({
      companyName: 'BinaCart',
      companyLogoUrl: '/src/assets/images/company_logo_binacart_1796106150698.jpg',
    })
    .returning();
  return created[0];
}

settingsRouter.use(requireAuth, requireAdmin);

settingsRouter.get('/', async (_req, res) => {
  try {
    const data = await getOrCreateGlobalSettings();
    return res.json({ success: true, data });
  } catch (err) {
    console.error('Failed to get settings:', err);
    return res.status(500).json({ success: false, error: 'Failed to load settings' });
  }
});

settingsRouter.put('/', validateBody(settingsSchema), async (req, res) => {
  try {
    const current = await getOrCreateGlobalSettings();
    const updated = await db
      .update(globalSettings)
      .set({
        ...req.body,
        updatedAt: new Date(),
      })
      .where(eq(globalSettings.id, current.id))
      .returning();

    await db
      .update(playlists)
      .set({ revision: sql`${playlists.revision} + 1`, updatedAt: new Date() })
      .where(eq(playlists.isActive, true));

    await db.insert(playbackLogs).values({
      advertisementName: 'Global Display Settings',
      eventType: 'admin_action',
      details: 'Updated company logo and global ticker configuration',
    });

    return res.json({ success: true, data: updated[0] });
  } catch (err) {
    console.error('Failed to update settings:', err);
    return res.status(500).json({ success: false, error: 'Failed to save settings' });
  }
});
