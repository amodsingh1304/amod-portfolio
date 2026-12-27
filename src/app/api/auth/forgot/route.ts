import { NextResponse, type NextRequest } from 'next/server';
import { cleanEmail, errorResponse, readBody } from '@/lib/authApi';
import { TooManyCodesError, sendResetCode } from '@/lib/emailCodes';
import { NO_STORE, isSameOrigin, jsonError, tooManyRequests } from '@/lib/http';
import { clientIp, rateLimit } from '@/lib/rateLimit';

/**
 * Emails a password reset code (sent by this site). Answers the same whether or not the address
 * has an account, so this cannot be used to find out who has signed up.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);

  const limit = await rateLimit(`forgot:${clientIp(request)}`, 5, 60 * 60 * 1000);
  if (limit.limited) return tooManyRequests('Too many reset requests. Try again later.', limit);

  const body = await readBody<{ email: unknown }>(request);
  if (body instanceof NextResponse) return body;
  const email = cleanEmail(body.email);
  if (!email) return jsonError('Enter a valid email address', 400);

  try {
    await sendResetCode(email);
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof TooManyCodesError) return jsonError(error.message, 429);
    return errorResponse(error);
  }
}
