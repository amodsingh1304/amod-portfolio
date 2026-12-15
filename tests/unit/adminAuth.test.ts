import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  changeAdminPassword,
  confirmRecoveryEmail,
  createPasswordResetCode,
  hasAdminSession,
  removeRecoveryEmail,
  resetAdminPassword,
  startRecoveryEmailChange,
  verifyAdminPassword,
} from '@/lib/auth/admin';
import { readCredentials } from '@/lib/auth/store';
import { CODE_MAX_ATTEMPTS, CODE_MINUTES } from '@/lib/passwordPolicy';
import { SESSION_COOKIE, createSessionToken } from '@/lib/session';

// Runs the real flow against the development file store, in a throwaway folder.
const ENV_PASSWORD = 'the original env password';
let folder: string;

const jar = (token?: string) => ({
  get: (name: string) => (name === SESSION_COOKIE && token ? { value: token } : undefined),
});

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'admin-auth-'));
  vi.spyOn(process, 'cwd').mockReturnValue(folder);
  vi.stubEnv('ADMIN_PASSWORD', ENV_PASSWORD);
  vi.stubEnv('SESSION_SECRET', 'test-secret-that-is-at-least-32-characters-long');
  vi.stubEnv('SUPABASE_URL', '');
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');
});

afterEach(async () => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await rm(folder, { recursive: true, force: true });
});

describe('admin password', () => {
  it('uses ADMIN_PASSWORD until a password is changed', async () => {
    await expect(verifyAdminPassword(ENV_PASSWORD)).resolves.toBe(true);
    await expect(verifyAdminPassword('something else')).resolves.toBe(false);
  });

  it('switches to the new password and ends older sessions', async () => {
    const oldSession = createSessionToken(Date.now() - 1000);
    await expect(hasAdminSession(jar(oldSession))).resolves.toBe(true);

    await changeAdminPassword('a brand new password');

    await expect(verifyAdminPassword('a brand new password')).resolves.toBe(true);
    await expect(verifyAdminPassword(ENV_PASSWORD)).resolves.toBe(false);
    await expect(hasAdminSession(jar(oldSession))).resolves.toBe(false);
    await expect(hasAdminSession(jar(createSessionToken()))).resolves.toBe(true);

    const stored = await readCredentials();
    expect(stored.passwordHash).toMatch(/^scrypt\$/);
    expect(JSON.stringify(stored)).not.toContain('a brand new password');
  });

  it('rejects sessions without a valid cookie', async () => {
    await expect(hasAdminSession(jar())).resolves.toBe(false);
    await expect(hasAdminSession(jar('1.2.3'))).resolves.toBe(false);
  });
});

/** A code that is not `code`, of the same shape. */
const wrongCode = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, '0');

describe('reset codes', () => {
  it('set a new password once, then stop working', async () => {
    const code = await createPasswordResetCode();
    expect(code).toMatch(/^\d{6}$/);
    expect(JSON.stringify(await readCredentials())).not.toContain(`"${code}"`);

    await expect(resetAdminPassword(code, 'password from the email')).resolves.toBe('ok');
    await expect(verifyAdminPassword('password from the email')).resolves.toBe(true);
    await expect(resetAdminPassword(code, 'trying the code again')).resolves.toBe('expired');
    await expect(verifyAdminPassword('trying the code again')).resolves.toBe(false);
  });

  it('reject wrong and replaced codes', async () => {
    const first = await createPasswordResetCode();
    const second = await createPasswordResetCode();
    await expect(resetAdminPassword(wrongCode(second), 'whatever password')).resolves.toBe('wrong');
    if (first !== second) {
      await expect(resetAdminPassword(first, 'whatever password')).resolves.toBe('wrong');
    }
    await expect(resetAdminPassword(second, 'whatever password')).resolves.toBe('ok');
  });

  it(`stop working after ${CODE_MAX_ATTEMPTS} wrong tries`, async () => {
    const code = await createPasswordResetCode();
    for (let i = 1; i < CODE_MAX_ATTEMPTS; i++) {
      await expect(resetAdminPassword(wrongCode(code), 'guessing password')).resolves.toBe('wrong');
    }
    await expect(resetAdminPassword(wrongCode(code), 'guessing password')).resolves.toBe('expired');
    await expect(resetAdminPassword(code, 'the right code, too late')).resolves.toBe('expired');
    await expect(verifyAdminPassword(ENV_PASSWORD)).resolves.toBe(true);
  });

  it('expire', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const code = await createPasswordResetCode();
    vi.setSystemTime(Date.now() + CODE_MINUTES * 60 * 1000 + 1);
    await expect(resetAdminPassword(code, 'too late for this')).resolves.toBe('expired');
    await expect(verifyAdminPassword(ENV_PASSWORD)).resolves.toBe(true);
  });

  it('are cleared by a normal password change', async () => {
    const code = await createPasswordResetCode();
    await changeAdminPassword('changed in the dashboard');
    await expect(resetAdminPassword(code, 'then the old code')).resolves.toBe('expired');
  });
});

describe('recovery email', () => {
  it('is bound only after the emailed code is entered', async () => {
    const recipient = async () => (await readCredentials()).recoveryEmail;

    const code = await startRecoveryEmailChange('owner@gmail.com');
    expect(await recipient()).toBeNull();

    await expect(confirmRecoveryEmail(wrongCode(code))).resolves.toEqual({ result: 'wrong', email: null });
    expect(await recipient()).toBeNull();

    await expect(confirmRecoveryEmail(code)).resolves.toEqual({ result: 'ok', email: 'owner@gmail.com' });
    expect(await recipient()).toBe('owner@gmail.com');
    await expect(confirmRecoveryEmail(code)).resolves.toEqual({ result: 'expired', email: null });

    await removeRecoveryEmail();
    expect(await recipient()).toBeNull();
  });

  it(`gives up after ${CODE_MAX_ATTEMPTS} wrong tries`, async () => {
    const code = await startRecoveryEmailChange('owner@gmail.com');
    for (let i = 1; i < CODE_MAX_ATTEMPTS; i++) await confirmRecoveryEmail(wrongCode(code));
    await expect(confirmRecoveryEmail(wrongCode(code))).resolves.toMatchObject({ result: 'expired' });
    await expect(confirmRecoveryEmail(code)).resolves.toMatchObject({ result: 'expired' });
    expect((await readCredentials()).recoveryEmail).toBeNull();
  });

  it('keeps the bound address when the password changes', async () => {
    await confirmRecoveryEmail(await startRecoveryEmailChange('owner@gmail.com'));
    await changeAdminPassword('a brand new password');
    expect((await readCredentials()).recoveryEmail).toBe('owner@gmail.com');
  });
});
