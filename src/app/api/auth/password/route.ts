import type { SupabaseClient } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { authErrorResponse, errorResponse, readBody, requireUser } from '@/lib/authApi';
import { NO_STORE, isSameOrigin, jsonError, tooManyRequests } from '@/lib/http';
import { passwordProblem } from '@/lib/passwordPolicy';
import { rateLimit } from '@/lib/rateLimit';
import { createAuthClient } from '@/lib/supabase/auth';

const RECOVERY_WINDOW_SECONDS = 15 * 60;

/** True when this session was started from a password reset email in the last few minutes. */
async function recentlyRecovered(supabase: SupabaseClient): Promise<boolean> {
  const { data } = await supabase.auth.getClaims();
  const amr: unknown = data?.claims?.amr;
  if (!Array.isArray(amr)) return false;
  const cutoff = Date.now() / 1000 - RECOVERY_WINDOW_SECONDS;
  return amr.some(
    (entry) =>
      typeof entry === 'object' &&
      entry !== null &&
      ['recovery', 'otp'].includes((entry as { method?: string }).method ?? '') &&
      Number((entry as { timestamp?: number }).timestamp) >= cutoff,
  );
}

/**
 * Changes the signed-in user's password after checking the current one. Right after following a
 * reset email link the current password is not needed (that is the point of resetting it).
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);
  const user = await requireUser();
  if (user instanceof NextResponse) return user;

  const limit = await rateLimit(`password:${user.id}`, 5, 15 * 60 * 1000);
  if (limit.limited) return tooManyRequests('Too many attempts. Try again later.', limit);

  const body = await readBody<{ currentPassword: unknown; newPassword: unknown }>(request);
  if (body instanceof NextResponse) return body;
  const { currentPassword, newPassword } = body;
  const problem = passwordProblem(newPassword);
  if (problem) return jsonError(problem, 400);
  if (newPassword === currentPassword) {
    return jsonError('Choose a password different from your current one', 400);
  }

  try {
    const supabase = await createAuthClient();
    if (typeof currentPassword === 'string' && currentPassword) {
      const check = await supabase.auth.signInWithPassword({ email: user.email!, password: currentPassword });
      if (check.error) {
        if (check.error.code === 'invalid_credentials') {
          return jsonError('Your current password is incorrect', 400);
        }
        return authErrorResponse(check.error);
      }
    } else if (!(await recentlyRecovered(supabase))) {
      return jsonError('Enter your current password', 400);
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword as string });
    if (error) return authErrorResponse(error);
    await supabase.auth.signOut({ scope: 'others' });
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}
