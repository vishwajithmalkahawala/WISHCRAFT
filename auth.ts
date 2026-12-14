import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { getDb, getSessionSecret } from './db';

export const ADMIN_COOKIE_NAME = 'wishcraft_admin_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AdminSession {
  userId: number;
  username: string;
  role: string;
  exp: number;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function signSessionToken(payload: AdminSession): string {
  const secret = getSessionSecret();
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifySessionToken(token: string | undefined): AdminSession | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  if (!data || !sig) return null;

  const secret = getSessionSecret();
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(data)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(data, 'base64url').toString('utf8')
    ) as AdminSession;
    if (!parsed.exp || Date.now() / 1000 > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hasAdminAccount(): boolean {
  const db = getDb();
  const row = db
    .prepare('SELECT COUNT(*) as count FROM admin_users')
    .get() as { count: number };
  return Number(row?.count || 0) > 0;
}

export function createInitialAdmin(username: string, password: string): AdminSession {
  const db = getDb();
  if (hasAdminAccount()) {
    throw new Error('An admin account already exists.');
  }
  const cleanUser = username.trim().toLowerCase();
  if (cleanUser.length < 3) {
    throw new Error('Username must be at least 3 characters.');
  }
  if (password.length < 8) {
    throw new Error('Password must be at least 8 characters.');
  }

  const hash = hashPassword(password);
  const res = db
    .prepare('INSERT INTO admin_users (username, password_hash, role) VALUES (?, ?, ?)')
    .run(cleanUser, hash, 'owner');

  return {
    userId: Number(res.lastInsertRowid),
    username: cleanUser,
    role: 'owner',
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
}

export function authenticateAdmin(
  username: string,
  password: string
): AdminSession | null {
  const db = getDb();
  const cleanUser = username.trim().toLowerCase();
  const row = db
    .prepare('SELECT id, username, password_hash, role FROM admin_users WHERE username = ?')
    .get(cleanUser) as
    | { id: number; username: string; password_hash: string; role: string }
    | undefined;

  if (!row) return null;
  if (!verifyPassword(password, row.password_hash)) return null;

  return {
    userId: Number(row.id),
    username: String(row.username),
    role: String(row.role),
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
}

export function updateAdminPassword(
  userId: number,
  currentPassword: string,
  newPassword: string
): boolean {
  const db = getDb();
  if (newPassword.length < 8) {
    throw new Error('New password must be at least 8 characters.');
  }
  const row = db
    .prepare('SELECT password_hash FROM admin_users WHERE id = ?')
    .get(userId) as { password_hash: string } | undefined;

  if (!row || !verifyPassword(currentPassword, row.password_hash)) {
    return false;
  }

  const newHash = hashPassword(newPassword);
  db.prepare('UPDATE admin_users SET password_hash = ? WHERE id = ?').run(
    newHash,
    userId
  );
  return true;
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function setAdminSessionCookie(
  session: AdminSession,
  isHttps = false
): Promise<void> {
  const cookieStore = await cookies();
  const token = signSessionToken(session);
  cookieStore.set(ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearAdminSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_COOKIE_NAME);
}
