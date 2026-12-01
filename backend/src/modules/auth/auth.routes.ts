import crypto from 'crypto';
import { Router, type CookieOptions, type Request, type Response } from 'express';
import { eq, isNotNull } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../../../../src/db/index.ts';
import { playbackLogs, users } from '../../../../src/db/schema.ts';
import {
  ADMIN_REFRESH_TTL_MS,
  hashPassword,
  issueAdminAccessToken,
  issueAdminTokens,
  requireAuth,
  timingSafeStringMatch,
  verifyPassword,
  verifyRefreshToken,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { validateBody } from '../../middleware/validate.ts';

export const authRouter = Router();

const REFRESH_COOKIE = 'adplate_refresh';

function usesSessionCookie(req: Request): boolean {
  return req.get('X-Adplate-Session') === 'cookie';
}

function refreshCookieOptions(req: Request): CookieOptions {
  return {
    httpOnly: true,
    secure: req.secure || process.env.VERCEL === '1',
    sameSite: 'lax',
    path: '/api/v1/auth',
  };
}

function readRefreshCookie(req: Request): string | undefined {
  // Session tokens consist only of URL-safe base64 characters and a period.
  return req.get('Cookie')?.match(/(?:^|;\s*)adplate_refresh=([a-zA-Z0-9_.-]+)(?:;|$)/)?.[1];
}

authRouter.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  const fetchSite = req.get('Sec-Fetch-Site');
  if (usesSessionCookie(req) && fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
    return res.status(403).json({ success: false, error: 'A same-origin session request is required' });
  }
  next();
});

const setupSchema = z.object({
  email: z.string().trim().email('Valid email ID is required').max(160),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
  displayName: z.string().trim().min(2, 'Display name is required').max(80).default('Admin'),
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email ID is required').max(160),
  password: z.string().min(1, 'Password is required').max(128),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1),
});

const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

function sanitizeUser(u: typeof users.$inferSelect) {
  return {
    id: u.id,
    uid: u.uid,
    email: u.email,
    displayName: u.displayName,
    role: u.role,
    avatarUrl: u.avatarUrl,
    createdAt: u.createdAt,
  };
}

function sendLoginSession(req: Request, res: Response, user: typeof users.$inferSelect, status = 200) {
  const { accessToken, refreshToken } = issueAdminTokens(user);
  const profile = sanitizeUser(user);

  if (usesSessionCookie(req)) {
    res.cookie(REFRESH_COOKIE, refreshToken, { ...refreshCookieOptions(req), maxAge: ADMIN_REFRESH_TTL_MS });
    return res.status(status).json({ success: true, data: { accessToken, user: profile } });
  }

  return res.status(status).json({ success: true, data: { accessToken, refreshToken, user: profile } });
}

// Public status check: determines whether to show first-run admin setup or login form
authRouter.get('/status', async (_req, res) => {
  try {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
    const existingHashed = await db
      .select({ id: users.id })
      .from(users)
      .where(isNotNull(users.passwordHash))
      .limit(1);

    return res.json({
      success: true,
      data: {
        envConfigured: envPasscode.length > 0,
        initialized: envPasscode.length > 0 || Boolean(existingHashed[0]),
      },
    });
  } catch (err) {
    console.error('Failed to check auth status:', err);
    return res.status(500).json({ success: false, error: 'Failed to check auth status' });
  }
});

// One-time first-run admin claim route (locked permanently once an admin exists or ADMIN_PASSCODE is set)
authRouter.post('/setup', validateBody(setupSchema), async (req, res) => {
  try {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
    if (envPasscode.length > 0) {
      return res.status(403).json({
        success: false,
        error: 'Admin credentials are configured via server environment.',
      });
    }

    const email = req.body.email.toLowerCase();
    const passwordHash = hashPassword(req.body.password);

    const createdUser = await db.transaction(async (tx) => {
      const existing = await tx
        .select({ id: users.id })
        .from(users)
        .where(isNotNull(users.passwordHash))
        .limit(1);

      if (existing[0]) {
        return null;
      }

      const byEmail = await tx.select().from(users).where(eq(users.email, email)).limit(1);
      let userRow: typeof users.$inferSelect;
      if (byEmail[0]) {
        const updated = await tx
          .update(users)
          .set({
            passwordHash,
            displayName: req.body.displayName,
            role: 'admin',
            updatedAt: new Date(),
          })
          .where(eq(users.id, byEmail[0].id))
          .returning();
        userRow = updated[0];
      } else {
        const inserted = await tx
          .insert(users)
          .values({
            uid: `admin-${crypto.randomUUID()}`,
            email,
            passwordHash,
            displayName: req.body.displayName,
            role: 'admin',
          })
          .returning();
        userRow = inserted[0];
      }

      await tx.insert(playbackLogs).values({
        advertisementName: 'Admin Setup',
        eventType: 'admin_action',
        details: `Initial admin account claimed for ${email}`,
      });

      return userRow;
    });

    if (!createdUser) {
      return res.status(403).json({
        success: false,
        error: 'Administrator account has already been initialized. Please sign in.',
      });
    }

    return sendLoginSession(req, res, createdUser, 201);
  } catch (err) {
    console.error('Admin setup failed:', err);
    return res.status(500).json({ success: false, error: 'Failed to create admin account' });
  }
});

authRouter.post('/login', validateBody(loginSchema), async (req, res) => {
  try {
    const email = req.body.email.toLowerCase();
    const password = req.body.password;
    const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
    const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() || '';

    // Environment-configured passcode always takes precedence when set
    if (envPasscode.length > 0) {
      if (envEmail && !timingSafeStringMatch(email, envEmail)) {
        return res.status(401).json({ success: false, error: 'Invalid email ID or password' });
      }
      if (!timingSafeStringMatch(password, envPasscode)) {
        return res.status(401).json({ success: false, error: 'Invalid email ID or password' });
      }

      const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
      let userRow = existing[0];
      if (!userRow) {
        const inserted = await db
          .insert(users)
          .values({
            uid: `admin-${crypto.randomUUID()}`,
            email,
            displayName: email.split('@')[0] || 'Admin',
            role: 'admin',
          })
          .returning();
        userRow = inserted[0];
      }

      return sendLoginSession(req, res, userRow);
    }

    // Standard PostgreSQL scrypt password verification
    const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
    const userRow = rows[0];
    if (!userRow || !userRow.passwordHash || !verifyPassword(password, userRow.passwordHash)) {
      return res.status(401).json({ success: false, error: 'Invalid email ID or password' });
    }

    return sendLoginSession(req, res, userRow);
  } catch (err) {
    console.error('Login failed:', err);
    return res.status(500).json({ success: false, error: 'Sign in failed' });
  }
});

const validateRefreshBody = validateBody(refreshSchema);
authRouter.post('/refresh', (req, res, next) => {
  if (usesSessionCookie(req)) return next();
  return validateRefreshBody(req, res, next);
}, async (req, res) => {
  const cookieSession = usesSessionCookie(req);
  const refreshToken = cookieSession ? readRefreshCookie(req) : req.body.refreshToken;
  const verified = refreshToken ? verifyRefreshToken(refreshToken) : null;
  if (!verified) {
    return res.status(401).json({ success: false, error: 'Invalid or expired refresh token' });
  }
  try {
    const rows = await db.select().from(users).where(eq(users.id, verified.sub)).limit(1);
    const userRow = rows[0];
    if (!userRow || userRow.uid !== verified.uid) {
      return res.status(401).json({ success: false, error: 'Account not found' });
    }
    // Keep the cookie from sign-in so an in-flight refresh cannot restore it after logout.
    const tokens = cookieSession ? { accessToken: issueAdminAccessToken(userRow) } : issueAdminTokens(userRow);
    return res.json({
      success: true,
      data: {
        ...tokens,
        user: sanitizeUser(userRow),
      },
    });
  } catch (err) {
    console.error('Token refresh failed:', err);
    return res.status(500).json({ success: false, error: 'Session refresh failed' });
  }
});

authRouter.get('/me', requireAuth, async (req: AuthRequest, res) => {
  return res.json({ success: true, data: req.authUser });
});

authRouter.put(
  '/profile',
  requireAuth,
  validateBody(updateProfileSchema),
  async (req: AuthRequest, res) => {
    try {
      const updated = await db
        .update(users)
        .set({
          displayName: req.body.displayName,
          updatedAt: new Date(),
        })
        .where(eq(users.id, req.authUser!.id))
        .returning();

      await db.insert(playbackLogs).values({
        advertisementName: 'Admin Profile',
        eventType: 'admin_action',
        details: `Profile updated for ${req.authUser!.email}`,
      });

      return res.json({ success: true, data: sanitizeUser(updated[0]) });
    } catch (err) {
      console.error('Failed to update profile:', err);
      return res.status(500).json({ success: false, error: 'Failed to update profile' });
    }
  }
);

authRouter.put(
  '/password',
  requireAuth,
  validateBody(changePasswordSchema),
  async (req: AuthRequest, res) => {
    if (process.env.ADMIN_PASSCODE?.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Password is managed via environment configuration.',
      });
    }
    try {
      const rows = await db.select().from(users).where(eq(users.id, req.authUser!.id)).limit(1);
      const userRow = rows[0];
      if (!userRow || !userRow.passwordHash || !verifyPassword(req.body.currentPassword, userRow.passwordHash)) {
        return res.status(400).json({ success: false, error: 'Current password is incorrect' });
      }

      const nextHash = hashPassword(req.body.newPassword);
      await db
        .update(users)
        .set({ passwordHash: nextHash, updatedAt: new Date() })
        .where(eq(users.id, userRow.id));

      await db.insert(playbackLogs).values({
        advertisementName: 'Security',
        eventType: 'admin_action',
        details: `Password updated for ${userRow.email}`,
      });

      return res.json({ success: true, message: 'Password updated successfully' });
    } catch (err) {
      console.error('Password change failed:', err);
      return res.status(500).json({ success: false, error: 'Failed to update password' });
    }
  }
);

authRouter.post('/logout', (req, res, next) => {
  if (usesSessionCookie(req)) res.clearCookie(REFRESH_COOKIE, refreshCookieOptions(req));
  next();
}, requireAuth, async (req: AuthRequest, res) => {
  try {
    await db.insert(playbackLogs).values({
      advertisementName: 'Session',
      eventType: 'admin_action',
      details: `Signed out: ${req.authUser?.email ?? 'admin'}`,
    });
    return res.json({ success: true, message: 'Signed out' });
  } catch (err) {
    console.error('Logout log failed:', err);
    return res.json({ success: true, message: 'Signed out' });
  }
});
