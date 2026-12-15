import { NextResponse, type NextRequest } from 'next/server';
import {
  changeAdminPassword,
  credentialErrorResponse,
  hasAdminSession,
  setSessionCookie,
  verifyAdminPassword,
} from '@/lib/auth/admin';
import { HttpError, NO_STORE, isSameOrigin, jsonError, readJson, tooManyRequests } from '@/lib/http';
import { passwordProblem } from '@/lib/passwordPolicy';
import { clientIp, rateLimit } from '@/lib/rateLimit';

/** Changes the admin password. Needs a current session and the current password. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);
  if (!(await hasAdminSession(request.cookies))) return jsonError('Unauthorized', 401);

  const limit = await rateLimit(`password:${clientIp(request)}`, 5, 15 * 60 * 1000);
  if (limit.limited) return tooManyRequests('Too many attempts. Try again later.', limit);

  let body: { currentPassword?: unknown; newPassword?: unknown };
  try {
    body = ((await readJson(request, 2048)) ?? {}) as typeof body;
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.message, error.status);
    throw error;
  }

  const { currentPassword, newPassword } = body;
  if (typeof currentPassword !== 'string' || !currentPassword) {
    return jsonError('Enter your current password', 400);
  }
  const problem = passwordProblem(newPassword);
  if (problem) return jsonError(problem, 400);
  if (newPassword === currentPassword) {
    return jsonError('Choose a password different from your current one', 400);
  }

  try {
    if (!(await verifyAdminPassword(currentPassword))) {
      return jsonError('Your current password is incorrect', 400);
    }
    await changeAdminPassword(newPassword as string);
  } catch (error) {
    return credentialErrorResponse(error);
  }

  // The change ended every session, this one included; keep this browser signed in.
  const response = NextResponse.json({ success: true }, { headers: NO_STORE });
  setSessionCookie(response, request);
  return response;
}
