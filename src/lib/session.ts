// Server-only admin sessions: a signed, expiring token kept in an httpOnly cookie.
import { createHash, createHmac, timingSafeEqual } from 'crypto';
import type { NextRequest } from 'next/server';

export const SESSION_COOKIE = 'admin_session';
export const SESSION_MAX_AGE = 24 * 60 * 60; // seconds

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/',
};

function sign(value: string, secret: string): string {
  return createHmac('sha256', secret).update(value).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const digest = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(digest(a), digest(b));
}

export function isPasswordConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD);
}

export function checkPassword(password: unknown): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  return Boolean(expected) && typeof password === 'string' && safeEqual(password, expected!);
}

// The signing key is the admin password, so changing it ends all sessions.
export function createSessionToken(): string {
  const secret = process.env.ADMIN_PASSWORD;
  if (!secret) throw new Error('ADMIN_PASSWORD is not set');
  const expires = String(Date.now() + SESSION_MAX_AGE * 1000);
  return `${expires}.${sign(expires, secret)}`;
}

export function isAuthenticated(request: NextRequest): boolean {
  const secret = process.env.ADMIN_PASSWORD;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!secret || !token) return false;

  const [expires, signature] = token.split('.');
  if (!expires || !signature) return false;

  return safeEqual(signature, sign(expires, secret)) && Number(expires) > Date.now();
}
