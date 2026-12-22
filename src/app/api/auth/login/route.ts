import { NextResponse, type NextRequest } from 'next/server';
import { authErrorResponse, cleanEmail, errorResponse, readBody } from '@/lib/authApi';
import { NO_STORE, isSameOrigin, jsonError, tooManyRequests } from '@/lib/http';
import { sendSignupCode } from '@/lib/emailCodes';
import { clientIp, rateLimit } from '@/lib/rateLimit';
import { createAuthClient } from '@/lib/supabase/auth';

const WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);

  const body = await readBody<{ email: unknown; password: unknown }>(request);
  if (body instanceof NextResponse) return body;
  const email = cleanEmail(body.email);
  if (!email) return jsonError('Enter a valid email address', 400);
  if (typeof body.password !== 'string' || !body.password) return jsonError('Enter your password', 400);

  // Per visitor, and per account, so guesses spread over many addresses still hit a limit.
  for (const key of [`login:${clientIp(request)}`, `login-account:${email}`]) {
    const limit = await rateLimit(key, 10, WINDOW_MS);
    if (limit.limited) return tooManyRequests('Too many attempts. Try again later.', limit);
  }

  try {
    const supabase = await createAuthClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password: body.password });
    if (error) {
      if (error.code === 'invalid_credentials') return jsonError('Wrong email or password', 401);
      if (error.code === 'email_not_confirmed') {
        // The password is right, so it is the owner: email them a fresh code.
        let sent = true;
        try {
          await sendSignupCode(email, body.password);
        } catch (sendError) {
          console.error('Sending a sign-up code failed:', sendError);
          sent = false;
        }
        return jsonError(
          sent
            ? 'Your email is not confirmed yet. We just emailed you a new code.'
            : 'Your email is not confirmed yet. Enter the code from your latest email, or ask for a new one below.',
          403,
          { needsConfirmation: true },
        );
      }
      return authErrorResponse(error);
    }
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}
