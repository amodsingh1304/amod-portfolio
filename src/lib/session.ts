// Admin sessions: a signed, expiring token in an httpOnly cookie. No server-side state.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'admin_session';
export const SESSION_MAX_AGE_SECONDS = 24 * 60 * 60;
const MIN_SECRET_LENGTH = 32;

export type CookieReader = { get(name: string): { value: string } | undefined };

/** Why admin login is unavailable, or null when it is configured. For server logs only. */
export function authConfigError(): string | null {
  if (!process.env.ADMIN_PASSWORD) return 'ADMIN_PASSWORD is not set';
  const secret = process.env.SESSION_SECRET ?? '';
  if (!secret) return 'SESSION_SECRET is not set in this environment';
  if (secret.length < MIN_SECRET_LENGTH) {
    return `SESSION_SECRET is ${secret.length} characters long; it must be at least ${MIN_SECRET_LENGTH}`;
  }
  return null;
}

function credentials(): { password: string; secret: string } | null {
  if (authConfigError()) return null;
  return { password: process.env.ADMIN_PASSWORD!, secret: process.env.SESSION_SECRET! };
}

const digest = (value: string) => createHash('sha256').update(value).digest();

/** Constant-time comparison of two strings of any length. */
function safeEqual(a: string, b: string): boolean {
  return timingSafeEqual(digest(a), digest(b));
}

/** Compares with ADMIN_PASSWORD. Once a password is changed in the admin, the saved hash is used instead. */
export function matchesEnvPassword(password: unknown): boolean {
  const config = credentials();
  return Boolean(config) && typeof password === 'string' && safeEqual(password, config!.password);
}

// The password's hash is part of the signature, so changing either the
// password or SESSION_SECRET ends every existing session.
function sign(payload: string, config: { password: string; secret: string }): string {
  return createHmac('sha256', config.secret)
    .update(`${payload}.${digest(config.password).toString('base64url')}`)
    .digest('base64url');
}

export function createSessionToken(now = Date.now()): string {
  const config = credentials();
  if (!config) throw new Error('Admin login is not configured');
  const payload = `${now + SESSION_MAX_AGE_SECONDS * 1000}.${randomBytes(16).toString('base64url')}`;
  return `${payload}.${sign(payload, config)}`;
}

export function verifySessionToken(token: string | undefined, now = Date.now()): boolean {
  const config = credentials();
  if (!config || !token) return false;

  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [expires, nonce, signature] = parts;
  const expiresAt = Number(expires);

  return (
    Number.isSafeInteger(expiresAt) &&
    expiresAt > now &&
    safeEqual(signature, sign(`${expires}.${nonce}`, config))
  );
}

/** When a token was issued (epoch ms), derived from its expiry. Null for malformed tokens. */
export function sessionIssuedAt(token: string): number | null {
  const expiresAt = Number(token.split('.')[0]);
  return Number.isSafeInteger(expiresAt) ? expiresAt - SESSION_MAX_AGE_SECONDS * 1000 : null;
}

/** A valid token issued no earlier than the last password change, which ends every older session. */
export function isSessionCurrent(
  token: string | undefined,
  passwordChangedAt: number | null,
  now = Date.now(),
): boolean {
  if (!token || !verifySessionToken(token, now)) return false;
  if (passwordChangedAt === null) return true;
  const issuedAt = sessionIssuedAt(token);
  return issuedAt !== null && issuedAt >= passwordChangedAt;
}

/**
 * Signature and expiry only, with no database read: fast enough for the proxy's redirects.
 * Pages and API routes use hasAdminSession, which also honours password changes.
 */
export function isAuthenticated(cookies: CookieReader): boolean {
  return verifySessionToken(cookies.get(SESSION_COOKIE)?.value);
}

/** Secure everywhere except plain-http local development. */
export function sessionCookieOptions(url: URL) {
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  return {
    httpOnly: true,
    secure: url.protocol === 'https:' || (process.env.NODE_ENV === 'production' && !isLocal),
    sameSite: 'strict' as const,
    path: '/',
  };
}
