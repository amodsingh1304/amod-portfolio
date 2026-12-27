import { NextResponse, type NextRequest } from 'next/server';
import { cleanEmail, errorResponse, readBody } from '@/lib/authApi';
import { sendSignupCode } from '@/lib/emailCodes';
import { NO_STORE, isSameOrigin, jsonError, tooManyRequests } from '@/lib/http';
import { clientIp, rateLimit } from '@/lib/rateLimit';
import { checkPassword } from '@/lib/supabase/auth';

/**
 * Emails a new sign-up code. Needs the account's password, so nobody else can trigger emails to it
 * (or, worse, give an unconfirmed account a password of their choosing).
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);

  const limit = await rateLimit(`resend:${clientIp(request)}`, 5, 60 * 60 * 1000);
  if (limit.limited) return tooManyRequests('Too many codes requested. Try again later.', limit);

  const body = await readBody<{ email: unknown; password: unknown }>(request);
  if (body instanceof NextResponse) return body;
  const email = cleanEmail(body.email);
  if (!email) return jsonError('Enter a valid email address', 400);
  if (typeof body.password !== 'string' || !body.password) return jsonError('Enter your password', 400);

  try {
    const status = await checkPassword(email, body.password);
    if (status === 'wrong') return jsonError('Wrong email or password', 401);
    if (status === 'confirmed') return jsonError('Your email is already confirmed. Just log in.', 409);

    await sendSignupCode(email, body.password);
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}
