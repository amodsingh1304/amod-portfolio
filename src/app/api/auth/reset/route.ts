import { NextResponse, type NextRequest } from 'next/server';
import { credentialErrorResponse, resetAdminPassword } from '@/lib/auth/admin';
import { HttpError, NO_STORE, isSameOrigin, jsonError, readJson, tooManyRequests } from '@/lib/http';
import { codeProblem, normalizeCode, passwordProblem } from '@/lib/passwordPolicy';
import { clientIp, rateLimit } from '@/lib/rateLimit';

const WINDOW_MS = 15 * 60 * 1000;

/** Sets a new password using the code emailed by /api/auth/forgot. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);

  // Per visitor, and overall, so spreading guesses over many addresses does not help either.
  for (const [key, max] of [[`reset:${clientIp(request)}`, 10] as const, ['reset:all', 20] as const]) {
    const limit = await rateLimit(key, max, WINDOW_MS);
    if (limit.limited) return tooManyRequests('Too many attempts. Try again later.', limit);
  }

  let body: { code?: unknown; newPassword?: unknown };
  try {
    body = ((await readJson(request, 2048)) ?? {}) as typeof body;
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.message, error.status);
    throw error;
  }

  const code = typeof body.code === 'string' ? normalizeCode(body.code) : body.code;
  const problem = codeProblem(code) ?? passwordProblem(body.newPassword);
  if (problem) return jsonError(problem, 400);

  try {
    const result = await resetAdminPassword(code as string, body.newPassword as string);
    if (result === 'wrong') return jsonError('That code is not right. Check the email and try again.', 400);
    if (result === 'expired') {
      return jsonError('This code has expired or was tried too many times. Send a new one.', 410);
    }
  } catch (error) {
    return credentialErrorResponse(error, "Password reset isn't available right now.");
  }

  return NextResponse.json({ success: true }, { headers: NO_STORE });
}
