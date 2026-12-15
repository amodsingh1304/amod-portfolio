import { NextResponse, type NextRequest } from 'next/server';
import { credentialErrorResponse, setSessionCookie, verifyAdminPassword } from '@/lib/auth/admin';
import { HttpError, NO_STORE, isSameOrigin, jsonError, readJson, tooManyRequests } from '@/lib/http';
import { clientIp, rateLimit, resetRateLimit } from '@/lib/rateLimit';
import { authConfigError } from '@/lib/session';

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);

  const configError = authConfigError();
  if (configError) {
    console.error(`Admin login disabled: ${configError}`);
    return jsonError('Admin login is not configured', 503);
  }

  const limitKey = `login:${clientIp(request)}`;
  const limit = await rateLimit(limitKey, MAX_ATTEMPTS, WINDOW_MS);
  if (limit.limited) return tooManyRequests('Too many attempts. Try again later.', limit);

  try {
    const body = await readJson(request, 1024);
    const password = (body as { password?: unknown } | null)?.password;
    if (typeof password !== 'string' || !password) return jsonError('Password is required', 400);
    if (!(await verifyAdminPassword(password))) return jsonError('Invalid password', 401);
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.message, error.status);
    return credentialErrorResponse(error);
  }

  await resetRateLimit(limitKey);
  const response = NextResponse.json({ success: true }, { headers: NO_STORE });
  setSessionCookie(response, request);
  return response;
}
