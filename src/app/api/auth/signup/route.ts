import { NextResponse, type NextRequest } from 'next/server';
import { cleanEmail, errorResponse, readBody } from '@/lib/authApi';
import { sendSignupCode } from '@/lib/emailCodes';
import { NO_STORE, isSameOrigin, jsonError, tooManyRequests } from '@/lib/http';
import { passwordProblem } from '@/lib/passwordPolicy';
import { isUsernameTaken } from '@/lib/portfolios';
import { clientIp, rateLimit } from '@/lib/rateLimit';
import { findAccountByEmail } from '@/lib/supabase/admin';
import { normalizeUsername, usernameProblem } from '@/lib/username';

type Body = { email: unknown; password: unknown; username: unknown };

function emailInUse(confirmed: boolean) {
  return jsonError(
    confirmed
      ? 'An account with this email already exists. Log in, or use "Forgot password?" if you don\'t remember the password.'
      : 'This email has already signed up but is not confirmed yet. Log in to get a new code.',
    409,
    { emailInUse: true },
  );
}

/**
 * Creates an unconfirmed account and emails a code to confirm the address (sent by this site, not
 * Supabase). The portfolio is created with the chosen username once the user opens the dashboard.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);

  // Generous, so typing mistakes don't lock anyone out, but enough to stop bulk email checking.
  const ip = clientIp(request);
  const attempts = await rateLimit(`signup-attempt:${ip}`, 30, 60 * 60 * 1000);
  if (attempts.limited) return tooManyRequests('Too many attempts. Try again later.', attempts);

  const body = await readBody<Body>(request);
  if (body instanceof NextResponse) return body;

  const email = cleanEmail(body.email);
  if (!email) return jsonError('Enter a valid email address', 400);
  const problem = passwordProblem(body.password);
  if (problem) return jsonError(problem, 400);
  const username = typeof body.username === 'string' ? normalizeUsername(body.username) : '';
  const usernameIssue = usernameProblem(username);
  if (usernameIssue) return jsonError(usernameIssue, 400);

  try {
    if (await isUsernameTaken(username)) {
      return jsonError('That username is taken. Please choose another', 409);
    }
    // One account per email. An unconfirmed one keeps its password: only its owner may resend.
    const existing = await findAccountByEmail(email);
    if (existing) return emailInUse(existing.confirmed);

    // Only sign-ups that get this far create an account, so only they use up the strict limit.
    const limit = await rateLimit(`signup:${ip}`, 5, 60 * 60 * 1000);
    if (limit.limited) return tooManyRequests('Too many sign-ups from here. Try again later.', limit);

    const result = await sendSignupCode(email, body.password as string, username);
    if (result === 'exists') return emailInUse(true);
    return NextResponse.json({ success: true, needsConfirmation: true }, { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}
