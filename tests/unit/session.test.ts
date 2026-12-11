import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  authConfigError,
  checkPassword,
  createSessionToken,
  isAuthenticated,
  sessionCookieOptions,
  verifySessionToken,
} from '@/lib/session';

const SECRET = 'test-secret-that-is-at-least-32-characters-long';

beforeEach(() => {
  vi.stubEnv('ADMIN_PASSWORD', 'correct horse battery staple');
  vi.stubEnv('SESSION_SECRET', SECRET);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('configuration', () => {
  it('is ready when both values are set', () => {
    expect(authConfigError()).toBeNull();
  });

  it('requires a password', () => {
    vi.stubEnv('ADMIN_PASSWORD', '');
    expect(authConfigError()).toMatch(/ADMIN_PASSWORD/);
    expect(checkPassword('')).toBe(false);
  });

  it('requires a long session secret', () => {
    vi.stubEnv('SESSION_SECRET', 'short');
    expect(authConfigError()).toMatch(/SESSION_SECRET/);
    expect(() => createSessionToken()).toThrow();
  });
});

describe('checkPassword', () => {
  it('accepts only the exact password', () => {
    expect(checkPassword('correct horse battery staple')).toBe(true);
    expect(checkPassword('correct horse battery stapl')).toBe(false);
    expect(checkPassword('')).toBe(false);
    expect(checkPassword(undefined)).toBe(false);
    expect(checkPassword(['correct horse battery staple'])).toBe(false);
  });
});

describe('session tokens', () => {
  it('round-trips a fresh token', () => {
    expect(verifySessionToken(createSessionToken())).toBe(true);
  });

  it('gives every session a different token', () => {
    expect(createSessionToken(1000)).not.toBe(createSessionToken(1000));
  });

  it('expires', () => {
    const issuedAt = Date.now();
    const token = createSessionToken(issuedAt);
    expect(verifySessionToken(token, issuedAt + SESSION_MAX_AGE_SECONDS * 1000 - 1)).toBe(true);
    expect(verifySessionToken(token, issuedAt + SESSION_MAX_AGE_SECONDS * 1000 + 1)).toBe(false);
  });

  it('rejects tampering', () => {
    const [expires, nonce, signature] = createSessionToken().split('.');
    const later = String(Number(expires) + 10 ** 9);
    expect(verifySessionToken(`${later}.${nonce}.${signature}`)).toBe(false);
    expect(verifySessionToken(`${expires}.other.${signature}`)).toBe(false);
    expect(verifySessionToken(`${expires}.${nonce}.${signature}x`)).toBe(false);
    expect(verifySessionToken(`${expires}.${signature}`)).toBe(false);
    expect(verifySessionToken('')).toBe(false);
    expect(verifySessionToken(undefined)).toBe(false);
  });

  it('ends all sessions when the password changes', () => {
    const token = createSessionToken();
    vi.stubEnv('ADMIN_PASSWORD', 'a new password');
    expect(verifySessionToken(token)).toBe(false);
  });

  it('ends all sessions when the secret changes', () => {
    const token = createSessionToken();
    vi.stubEnv('SESSION_SECRET', `${SECRET}-rotated`);
    expect(verifySessionToken(token)).toBe(false);
  });

  it('reads the session from cookies', () => {
    const token = createSessionToken();
    const jar = (value?: string) => ({
      get: (name: string) => (name === SESSION_COOKIE && value ? { value } : undefined),
    });
    expect(isAuthenticated(jar(token))).toBe(true);
    expect(isAuthenticated(jar())).toBe(false);
  });
});

describe('sessionCookieOptions', () => {
  it('is httpOnly, strict and secure over https', () => {
    expect(sessionCookieOptions(new URL('https://site.example/x'))).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
    });
  });

  it('allows plain http only on localhost', () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(sessionCookieOptions(new URL('http://localhost:3000')).secure).toBe(false);
    expect(sessionCookieOptions(new URL('http://site.example')).secure).toBe(true);
  });
});
