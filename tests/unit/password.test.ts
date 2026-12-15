import { describe, expect, it, vi } from 'vitest';
import { hashOneTimeCode, hashPassword, newOneTimeCode, verifyPasswordHash } from '@/lib/auth/password';
import {
  PASSWORD_MIN_LENGTH,
  codeProblem,
  newPasswordProblem,
  normalizeCode,
  passwordProblem,
} from '@/lib/passwordPolicy';

describe('password hashing', () => {
  it('verifies the right password and rejects others', async () => {
    const hash = await hashPassword('correct horse battery staple');
    expect(hash.startsWith('scrypt$16384$8$1$')).toBe(true);
    await expect(verifyPasswordHash('correct horse battery staple', hash)).resolves.toBe(true);
    await expect(verifyPasswordHash('correct horse battery stapl', hash)).resolves.toBe(false);
    await expect(verifyPasswordHash('', hash)).resolves.toBe(false);
  });

  it('salts every hash', async () => {
    const [a, b] = await Promise.all([hashPassword('same password!'), hashPassword('same password!')]);
    expect(a).not.toBe(b);
  });

  it('treats equivalent Unicode forms as the same password', async () => {
    const hash = await hashPassword('café au lait 42');
    await expect(verifyPasswordHash('café au lait 42', hash)).resolves.toBe(true);
  });

  it('rejects malformed stored values instead of throwing', async () => {
    for (const stored of [
      '',
      'plain-text',
      'bcrypt$x$y',
      'scrypt$abc$8$1$c2FsdA$a2V5',
      'scrypt$16384$8$1$c2FsdA$c2hvcnQ',
    ]) {
      await expect(verifyPasswordHash('anything', stored)).resolves.toBe(false);
    }
  });
});

describe('one-time codes', () => {
  it('are six digits and stored only as a keyed hash', () => {
    vi.stubEnv('SESSION_SECRET', 'test-secret-that-is-at-least-32-characters-long');
    const code = newOneTimeCode();
    expect(code).toMatch(/^\d{6}$/);
    const hash = hashOneTimeCode(code, 'reset');
    expect(hash).not.toContain(code);
    expect(hashOneTimeCode(code, 'reset')).toBe(hash);
    expect(hashOneTimeCode(code, 'email')).not.toBe(hash);
    vi.stubEnv('SESSION_SECRET', 'a-different-secret-that-is-at-least-32-chars');
    expect(hashOneTimeCode(code, 'reset')).not.toBe(hash);
    vi.unstubAllEnvs();
  });
});

describe('code policy', () => {
  it('accepts six digits, spaces removed', () => {
    expect(codeProblem(normalizeCode(' 123 456 '))).toBeNull();
    expect(codeProblem('12345')).not.toBeNull();
    expect(codeProblem('12345a')).not.toBeNull();
    expect(codeProblem(undefined)).not.toBeNull();
  });
});

describe('password policy', () => {
  it('accepts a long enough password', () => {
    expect(passwordProblem('a'.repeat(PASSWORD_MIN_LENGTH))).toBeNull();
    expect(passwordProblem('four random words here')).toBeNull();
  });

  it('explains what is wrong', () => {
    expect(passwordProblem('')).toBe('Enter a new password');
    expect(passwordProblem(undefined)).toBe('Enter a new password');
    expect(passwordProblem('abcd')).toMatch(/at least 5/);
    expect(passwordProblem('x'.repeat(129))).toMatch(/128 characters or fewer/);
    expect(passwordProblem(' padded password ')).toMatch(/spaces at the start or end/);
  });

  it('checks the confirmation', () => {
    expect(newPasswordProblem('four random words here', 'four random words here')).toBeNull();
    expect(newPasswordProblem('four random words here', 'four random words')).toBe(
      "The two passwords don't match",
    );
    expect(newPasswordProblem('abcd', 'abcd')).toMatch(/at least/);
  });
});
