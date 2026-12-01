import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../../../src/db/index.ts';
import { users } from '../../../src/db/schema.ts';

export const ADMIN_REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const ADMIN_TOKEN_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const PLAYER_SECRET = process.env.PLAYER_TOKEN_SECRET || crypto.randomBytes(32).toString('hex');

export interface AuthUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  role: string;
  avatarUrl: string | null;
}

export interface AuthRequest extends Request {
  authUser?: AuthUser;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function timingSafeStringMatch(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function signHmacToken(payload: Record<string, unknown>, secret: string): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyHmacToken<T extends { exp?: number; scope?: string }>(
  token: string,
  secret: string,
  expectedScope: string
): T | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T;
    if (!parsed.exp || parsed.exp < Date.now() || parsed.scope !== expectedScope) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

type AdminTokenUser = { id: number; uid: string; email: string; role: string };

export function issueAdminAccessToken(user: AdminTokenUser): string {
  return signHmacToken(
    {
      sub: user.id,
      uid: user.uid,
      email: user.email,
      role: user.role,
      scope: 'admin-access',
      exp: Date.now() + 1000 * 60 * 30, // 30 minutes
    },
    ADMIN_TOKEN_SECRET
  );
}

export function issueAdminTokens(user: AdminTokenUser) {
  const refreshToken = signHmacToken(
    {
      sub: user.id,
      uid: user.uid,
      scope: 'admin-refresh',
      exp: Date.now() + ADMIN_REFRESH_TTL_MS,
    },
    ADMIN_TOKEN_SECRET
  );

  return { accessToken: issueAdminAccessToken(user), refreshToken };
}

export function verifyRefreshToken(token: string): { sub: number; uid: string } | null {
  return verifyHmacToken<{ sub: number; uid: string; exp: number; scope: string }>(
    token,
    ADMIN_TOKEN_SECRET,
    'admin-refresh'
  );
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'Authentication required' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ success: false, error: 'Missing bearer token' });
  }

  const decoded = verifyHmacToken<{ sub: number; uid: string; exp: number; scope: string }>(
    token,
    ADMIN_TOKEN_SECRET,
    'admin-access'
  );

  if (!decoded) {
    return res.status(401).json({ success: false, error: 'Invalid or expired session token' });
  }

  try {
    const rows = await db.select().from(users).where(eq(users.id, decoded.sub)).limit(1);
    const userRecord = rows[0];
    if (!userRecord) {
      return res.status(401).json({ success: false, error: 'User account not found' });
    }

    req.authUser = {
      id: userRecord.id,
      uid: userRecord.uid,
      email: userRecord.email,
      displayName: userRecord.displayName,
      role: userRecord.role,
      avatarUrl: userRecord.avatarUrl,
    };
    return next();
  } catch (err) {
    console.error('Auth user lookup failed:', err);
    return res.status(500).json({ success: false, error: 'Authentication verification error' });
  }
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.authUser || !['admin', 'editor'].includes(req.authUser.role)) {
    return res.status(403).json({ success: false, error: 'Insufficient permissions' });
  }
  return next();
}

export function issuePlayerToken(playerKey = 'primary-tv-screen'): string {
  return signHmacToken(
    {
      playerKey,
      scope: 'tv-display',
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
    },
    PLAYER_SECRET
  );
}

export function verifyPlayerToken(token: string): { playerKey: string; scope: string } | null {
  return verifyHmacToken<{ playerKey: string; scope: string; exp: number }>(
    token,
    PLAYER_SECRET,
    'tv-display'
  );
}

export function requirePlayerAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers['x-player-token'];
  const token = typeof header === 'string' ? header.trim() : '';
  if (!token) {
    return res.status(401).json({ success: false, error: 'Player session token required' });
  }
  const verified = verifyPlayerToken(token);
  if (!verified) {
    return res.status(401).json({ success: false, error: 'Invalid or expired player token' });
  }
  (req as Request & { playerKey?: string }).playerKey = verified.playerKey;
  return next();
}
