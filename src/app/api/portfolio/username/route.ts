import { NextResponse, type NextRequest } from 'next/server';
import { errorResponse, readBody, requireUser } from '@/lib/authApi';
import { VERSION_HEADER } from '@/lib/constants';
import { NO_STORE, isSameOrigin, jsonError, tooManyRequests } from '@/lib/http';
import { changeUsername, isUsernameTaken } from '@/lib/portfolios';
import { clientIp, rateLimit } from '@/lib/rateLimit';
import { getSupabase } from '@/lib/supabase/admin';
import { normalizeUsername, usernameProblem } from '@/lib/username';
import { revalidatePortfolios } from '@/lib/revalidate';

/** Live check while someone types a username: `?name=…` → `{ available, problem }`. */
export async function GET(request: NextRequest) {
  const limit = await rateLimit(`username-check:${clientIp(request)}`, 60, 60 * 1000);
  if (limit.limited) return tooManyRequests('Too many checks. Slow down a little.', limit);

  const username = normalizeUsername(request.nextUrl.searchParams.get('name') ?? '');
  const problem = usernameProblem(username);
  if (problem) return NextResponse.json({ available: false, problem }, { headers: NO_STORE });
  if (!getSupabase()) return NextResponse.json({ available: true, problem: null }, { headers: NO_STORE });

  try {
    const taken = await isUsernameTaken(username);
    return NextResponse.json(
      { available: !taken, problem: taken ? 'That username is taken' : null },
      { headers: NO_STORE },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

/** Moves the signed-in user's portfolio to a new username. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);
  const user = await requireUser();
  if (user instanceof NextResponse) return user;

  // Changing address often would break every link people have shared.
  const limit = await rateLimit(`username-change:${user.id}`, 5, 24 * 60 * 60 * 1000);
  if (limit.limited) return tooManyRequests('You have changed your username too often today.', limit);

  const body = await readBody<{ username: unknown }>(request);
  if (body instanceof NextResponse) return body;
  const username = typeof body.username === 'string' ? normalizeUsername(body.username) : '';
  const problem = usernameProblem(username);
  if (problem) return jsonError(problem, 400);

  try {
    const result = await changeUsername(user.id, username, request.headers.get(VERSION_HEADER));
    if (result.previous !== result.username) {
      revalidatePortfolios(result.previous, result.username);
    }
    return NextResponse.json(
      { success: true, username: result.username, version: result.version },
      { headers: NO_STORE },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
