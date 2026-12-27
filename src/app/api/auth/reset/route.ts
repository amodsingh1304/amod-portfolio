import { NextResponse, type NextRequest } from 'next/server';
import { authErrorResponse, cleanEmail, errorResponse, readBody } from '@/lib/authApi';
import { NO_STORE, isSameOrigin, jsonError, tooManyRequests } from '@/lib/http';
import { codeProblem, normalizeCode, passwordProblem } from '@/lib/passwordPolicy';
import { clientIp, rateLimit } from '@/lib/rateLimit';
import { createAuthClient } from '@/lib/supabase/auth';

/** Sets a new password with the code from the reset email. The user ends up signed in. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);

  const limit = await rateLimit(`reset:${clientIp(request)}`, 10, 15 * 60 * 1000);
  if (limit.limited) return tooManyRequests('Too many attempts. Try again later.', limit);

  const body = await readBody<{ email: unknown; code: unknown; password: unknown }>(request);
  if (body instanceof NextResponse) return body;
  const email = cleanEmail(body.email);
  if (!email) return jsonError('Enter a valid email address', 400);
  const code = typeof body.code === 'string' ? normalizeCode(body.code) : '';
  const problem = codeProblem(code) ?? passwordProblem(body.password);
  if (problem) return jsonError(problem, 400);

  try {
    const supabase = await createAuthClient();
    const verified = await supabase.auth.verifyOtp({ email, token: code, type: 'recovery' });
    if (verified.error) return authErrorResponse(verified.error);

    const { error } = await supabase.auth.updateUser({ password: body.password as string });
    if (error) return authErrorResponse(error);
    // Other devices may still hold the old password's session; end them.
    await supabase.auth.signOut({ scope: 'others' });
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}
