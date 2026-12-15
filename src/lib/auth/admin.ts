import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import { hashOneTimeCode, hashPassword, newOneTimeCode, verifyPasswordHash } from '@/lib/auth/password';
import {
  CredentialStoreNotReadyError,
  CredentialsUnavailableError,
  readCredentials,
  updateCredentials,
} from '@/lib/auth/store';
import { jsonError } from '@/lib/http';
import { CODE_MAX_ATTEMPTS, CODE_MINUTES } from '@/lib/passwordPolicy';
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  createSessionToken,
  isSessionCurrent,
  matchesEnvPassword,
  sessionCookieOptions,
  verifySessionToken,
  type CookieReader,
} from '@/lib/session';

/** Checks the saved password hash, or ADMIN_PASSWORD until a password has been changed. */
export async function verifyAdminPassword(password: string): Promise<boolean> {
  const { passwordHash } = await readCredentials();
  return passwordHash ? verifyPasswordHash(password, passwordHash) : matchesEnvPassword(password);
}

/** The authoritative session check for pages and API routes. Fails closed if storage is unreachable. */
export async function hasAdminSession(cookies: CookieReader): Promise<boolean> {
  const token = cookies.get(SESSION_COOKIE)?.value;
  // Cheap signature check first, so visitors without a valid cookie never cause a database read.
  if (!verifySessionToken(token)) return false;
  try {
    return isSessionCurrent(token, (await readCredentials()).passwordChangedAt);
  } catch {
    return false;
  }
}

const NO_RESET_CODE = { resetCodeHash: null, resetCodeExpiresAt: null, resetCodeAttempts: 0 };
const NO_PENDING_EMAIL = {
  pendingEmail: null,
  pendingEmailCodeHash: null,
  pendingEmailExpiresAt: null,
  pendingEmailAttempts: 0,
};

/** What happened to an emailed code: accepted, wrong (tries remain), or no longer usable. */
export type CodeResult = 'ok' | 'wrong' | 'expired';

function compareCode(
  code: string,
  purpose: 'reset' | 'email',
  hash: string | null,
  expiresAt: number | null,
): CodeResult {
  if (!hash || expiresAt === null || expiresAt <= Date.now()) return 'expired';
  const given = Buffer.from(hashOneTimeCode(code, purpose));
  const stored = Buffer.from(hash);
  return given.length === stored.length && timingSafeEqual(given, stored) ? 'ok' : 'wrong';
}

const codeExpiry = () => Date.now() + CODE_MINUTES * 60 * 1000;

/** Saves a new password. Every session issued before now stops working. */
export async function changeAdminPassword(newPassword: string): Promise<void> {
  const passwordHash = await hashPassword(newPassword);
  await updateCredentials(() => ({ passwordHash, passwordChangedAt: Date.now(), ...NO_RESET_CODE }));
}

/** Stores a new reset code (replacing any earlier one) and returns it for the email. */
export async function createPasswordResetCode(): Promise<string> {
  const code = newOneTimeCode();
  await updateCredentials(() => ({
    resetCodeHash: hashOneTimeCode(code, 'reset'),
    resetCodeExpiresAt: codeExpiry(),
    resetCodeAttempts: 0,
  }));
  return code;
}

/**
 * Sets a new password with the emailed code. A code works once; after CODE_MAX_ATTEMPTS
 * wrong tries it stops working, so guessing six digits is not practical.
 */
export async function resetAdminPassword(code: string, newPassword: string): Promise<CodeResult> {
  const passwordHash = await hashPassword(newPassword);
  let result: CodeResult = 'expired';

  await updateCredentials((current) => {
    result = compareCode(code, 'reset', current.resetCodeHash, current.resetCodeExpiresAt);
    if (result === 'ok') return { passwordHash, passwordChangedAt: Date.now(), ...NO_RESET_CODE };
    if (result === 'expired') return null;
    const attempts = current.resetCodeAttempts + 1;
    if (attempts < CODE_MAX_ATTEMPTS) return { resetCodeAttempts: attempts };
    result = 'expired';
    return NO_RESET_CODE;
  });
  return result;
}

/** Emails nothing itself: stores `email` as pending and returns the code to send to it. */
export async function startRecoveryEmailChange(email: string): Promise<string> {
  const code = newOneTimeCode();
  await updateCredentials(() => ({
    pendingEmail: email,
    pendingEmailCodeHash: hashOneTimeCode(code, 'email'),
    pendingEmailExpiresAt: codeExpiry(),
    pendingEmailAttempts: 0,
  }));
  return code;
}

/** Binds the pending address if `code` is the one emailed to it. */
export async function confirmRecoveryEmail(
  code: string,
): Promise<{ result: CodeResult; email: string | null }> {
  let result: CodeResult = 'expired';
  let email: string | null = null;

  await updateCredentials((current) => {
    result = current.pendingEmail
      ? compareCode(code, 'email', current.pendingEmailCodeHash, current.pendingEmailExpiresAt)
      : 'expired';
    if (result === 'ok') {
      email = current.pendingEmail;
      return { recoveryEmail: current.pendingEmail, ...NO_PENDING_EMAIL };
    }
    if (result === 'expired') return null;
    const attempts = current.pendingEmailAttempts + 1;
    if (attempts < CODE_MAX_ATTEMPTS) return { pendingEmailAttempts: attempts };
    result = 'expired';
    return NO_PENDING_EMAIL;
  });
  return { result, email };
}

/** Unbinds the recovery email; "Forgot password?" then has nowhere to send codes until one is added. */
export async function removeRecoveryEmail(): Promise<void> {
  await updateCredentials(() => ({ recoveryEmail: null, ...NO_PENDING_EMAIL }));
}

/**
 * Turns credential-store failures into responses. `publicMessage` replaces setup hints on
 * routes that signed-out visitors can call, so they learn nothing about the server.
 */
export function credentialErrorResponse(error: unknown, publicMessage?: string): NextResponse {
  if (error instanceof CredentialStoreNotReadyError) {
    if (publicMessage) console.error(error.message);
    return jsonError(publicMessage ?? error.message, 503);
  }
  if (error instanceof CredentialsUnavailableError) {
    return jsonError('This is temporarily unavailable. Please try again in a moment.', 503);
  }
  console.error('Admin credential operation failed:', error);
  return jsonError('Something went wrong. Please try again.', 500);
}

/** Signs this browser in with a fresh session. */
export function setSessionCookie(response: NextResponse, request: NextRequest): void {
  response.cookies.set(SESSION_COOKIE, createSessionToken(), {
    ...sessionCookieOptions(request.nextUrl),
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}
