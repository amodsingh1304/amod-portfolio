import { NextResponse, type NextRequest } from 'next/server';
import { createPasswordResetCode, credentialErrorResponse } from '@/lib/auth/admin';
import { readCredentials } from '@/lib/auth/store';
import { NO_STORE, isSameOrigin, jsonError, tooManyRequests } from '@/lib/http';
import { isMailConfigured, sendPasswordResetCode } from '@/lib/mailer';
import { CODE_MINUTES } from '@/lib/passwordPolicy';
import { clientIp, rateLimit } from '@/lib/rateLimit';

const HOUR_MS = 60 * 60 * 1000;
const NOT_SET_UP = "Password reset by email isn't set up for this site.";
const NO_RECOVERY_EMAIL =
  'No recovery email has been added yet. Log in with your password and add one on the Account page.';

/**
 * Emails a one-time reset code to the recovery email the admin added on the Account page, and
 * nowhere else. Anyone can ask; only that inbox receives it.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);

  if (!isMailConfigured()) {
    console.error('Password reset email is not set up: set SMTP_USER and SMTP_PASS.');
    return jsonError(NOT_SET_UP, 503);
  }

  // Per visitor, and overall, so nobody can flood the admin's inbox from many addresses.
  for (const [key, max] of [[`forgot:${clientIp(request)}`, 3] as const, ['forgot:all', 5] as const]) {
    const limit = await rateLimit(key, max, HOUR_MS);
    if (limit.limited) return tooManyRequests('Too many reset requests. Try again later.', limit);
  }

  let recipient: string | null;
  let code: string;
  try {
    recipient = (await readCredentials()).recoveryEmail;
    if (!recipient) return jsonError(NO_RECOVERY_EMAIL, 409);
    code = await createPasswordResetCode();
  } catch (error) {
    return credentialErrorResponse(error, NOT_SET_UP);
  }

  try {
    await sendPasswordResetCode(recipient, code, CODE_MINUTES);
  } catch (error) {
    console.error('Sending the password reset email failed:', error);
    return jsonError('The email could not be sent. Please try again later.', 502);
  }

  return NextResponse.json({ success: true }, { headers: NO_STORE });
}
