import { NextResponse, type NextRequest } from 'next/server';
import { authErrorResponse, cleanEmail, errorResponse, readBody } from '@/lib/authApi';
import { NO_STORE, isSameOrigin, jsonError, tooManyRequests } from '@/lib/http';
import { codeProblem, normalizeCode } from '@/lib/passwordPolicy';
import { clientIp, rateLimit } from '@/lib/rateLimit';
import { createAuthClient } from '@/lib/supabase/auth';

/** Confirms a new account's email with the code Supabase sent, and signs the user in. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);

  const limit = await rateLimit(`verify:${clientIp(request)}`, 10, 15 * 60 * 1000);
  if (limit.limited) return tooManyRequests('Too many attempts. Try again later.', limit);

  const body = await readBody<{ email: unknown; code: unknown }>(request);
  if (body instanceof NextResponse) return body;
  const email = cleanEmail(body.email);
  if (!email) return jsonError('Enter a valid email address', 400);
  const code = typeof body.code === 'string' ? normalizeCode(body.code) : '';
  const problem = codeProblem(code);
  if (problem) return jsonError(problem, 400);

  try {
    const supabase = await createAuthClient();
    const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
    if (error) return authErrorResponse(error);
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}
