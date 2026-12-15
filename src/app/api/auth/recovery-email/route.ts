import { NextResponse, type NextRequest } from 'next/server';
import {
  confirmRecoveryEmail,
  credentialErrorResponse,
  hasAdminSession,
  removeRecoveryEmail,
  startRecoveryEmailChange,
  verifyAdminPassword,
} from '@/lib/auth/admin';
import { CONTACT_LIMITS, EMAIL_PATTERN } from '@/lib/constants';
import { HttpError, NO_STORE, isSameOrigin, jsonError, readJson, tooManyRequests } from '@/lib/http';
import { isMailConfigured, sendRecoveryEmailCode } from '@/lib/mailer';
import { CODE_MINUTES, codeProblem, normalizeCode } from '@/lib/passwordPolicy';
import { clientIp, rateLimit } from '@/lib/rateLimit';

const WINDOW_MS = 15 * 60 * 1000;

type Body = { action?: unknown; currentPassword?: unknown; email?: unknown; code?: unknown };

/**
 * Binds the address "Forgot password?" emails codes to, in two steps:
 * - `send`: current password + new address → a code is emailed to that address.
 * - `verify`: the code → the address is bound.
 * - `remove`: current password → unbinds it.
 * Needs a session, and the password for send/remove, so a stolen session alone cannot redirect resets.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);
  if (!(await hasAdminSession(request.cookies))) return jsonError('Unauthorized', 401);

  const limit = await rateLimit(`recovery-email:${clientIp(request)}`, 10, WINDOW_MS);
  if (limit.limited) return tooManyRequests('Too many attempts. Try again later.', limit);

  let body: Body;
  try {
    body = ((await readJson(request, 2048)) ?? {}) as Body;
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.message, error.status);
    throw error;
  }

  try {
    if (body.action === 'verify') return await verify(body);
    if (body.action !== 'send' && body.action !== 'remove') return jsonError('Unknown action', 400);

    if (typeof body.currentPassword !== 'string' || !body.currentPassword) {
      return jsonError('Enter your current password', 400);
    }
    if (body.action === 'send') {
      const problem = emailProblem(body.email);
      if (problem) return jsonError(problem, 400);
    }
    if (!(await verifyAdminPassword(body.currentPassword))) {
      return jsonError('Your current password is incorrect', 400);
    }

    if (body.action === 'remove') {
      await removeRecoveryEmail();
      return NextResponse.json({ success: true, email: null }, { headers: NO_STORE });
    }
    return await send((body.email as string).trim().toLowerCase());
  } catch (error) {
    return credentialErrorResponse(error);
  }
}

function emailProblem(email: unknown): string | null {
  if (typeof email !== 'string' || !email.trim()) return 'Enter an email address';
  const value = email.trim();
  return value.length > CONTACT_LIMITS.email || !EMAIL_PATTERN.test(value)
    ? 'Please enter a valid email address'
    : null;
}

async function send(email: string) {
  if (!isMailConfigured()) {
    return jsonError('Email sending is not set up: set SMTP_USER and SMTP_PASS on the server.', 503);
  }
  const code = await startRecoveryEmailChange(email);
  try {
    await sendRecoveryEmailCode(email, code, CODE_MINUTES);
  } catch (error) {
    console.error('Sending the recovery email code failed:', error);
    return jsonError('Could not send an email to that address. Check it and try again.', 502);
  }
  return NextResponse.json({ success: true, pendingEmail: email }, { headers: NO_STORE });
}

async function verify(body: Body) {
  const code = typeof body.code === 'string' ? normalizeCode(body.code) : body.code;
  const problem = codeProblem(code);
  if (problem) return jsonError(problem, 400);

  const { result, email } = await confirmRecoveryEmail(code as string);
  if (result === 'wrong') return jsonError('That code is not right. Check the email and try again.', 400);
  if (result === 'expired') {
    return jsonError('This code has expired or was tried too many times. Send a new one.', 410);
  }
  return NextResponse.json({ success: true, email }, { headers: NO_STORE });
}
