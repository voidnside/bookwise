import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { db, sessions, users } from '@voidnside/db';
import { and, eq, gt } from 'drizzle-orm';
import { cookies } from 'next/headers';

const COOKIE_NAME = 'bookwise_session';
const SESSION_TTL_DAYS = 30;

// Password hashing with Node's built-in scrypt — no native dependencies.
const N = 16384;
const R = 8;
const P = 1;
const KEYLEN = 64;

export async function hashPassword(password: string): Promise<string> {
  const { scrypt, randomBytes: rb } = await import('node:crypto');
  const salt = rb(16).toString('hex');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, KEYLEN, { N, r: R, p: P }, (err, buf) =>
      err ? reject(err) : resolve(buf),
    );
  });
  return `scrypt$${N}$${R}$${P}$${salt}$${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, n, r, p, salt, hashHex] = parts;
  const { scrypt } = await import('node:crypto');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, KEYLEN, { N: Number(n), r: Number(r), p: Number(p) }, (err, buf) =>
      err ? reject(err) : resolve(buf),
    );
  });
  const expected = Buffer.from(hashHex, 'hex');
  return expected.length === derived.length && timingSafeEqual(expected, derived);
}

function sha256(input: string): string {
  return createHash('sha256').update(input).digest('hex');
}

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  await db.insert(sessions).values({ userId, tokenHash: sha256(token), expiresAt });
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: expiresAt,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (token) {
    await db.delete(sessions).where(eq(sessions.tokenHash, sha256(token)));
    store.delete(COOKIE_NAME);
  }
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
}

/** Current signed-in user, or null. Expired sessions are cleaned up lazily. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const rows = await db
    .select({ id: users.id, email: users.email, name: users.name })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, sha256(token)), gt(sessions.expiresAt, new Date())));

  if (rows.length === 0) return null;
  return rows[0];
}
