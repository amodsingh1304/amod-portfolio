import { NextResponse, type NextRequest } from 'next/server';
import { errorResponse, readBody, requireUser } from '@/lib/authApi';
import { NO_STORE, isSameOrigin, jsonError } from '@/lib/http';
import { setAcceptsMessages } from '@/lib/messages';

/** Lets new people write to the signed-in user, or not. The button on their card follows it. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  const body = await readBody<{ accepts: unknown }>(request);
  if (body instanceof NextResponse) return body;
  if (typeof body.accepts !== 'boolean') return jsonError('accepts must be true or false', 400);
  try {
    await setAcceptsMessages(user.id, body.accepts);
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}
