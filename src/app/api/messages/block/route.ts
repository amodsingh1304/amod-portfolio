import { NextResponse, type NextRequest } from 'next/server';
import { errorResponse, readBody, requireUser } from '@/lib/authApi';
import { NO_STORE, isSameOrigin, jsonError } from '@/lib/http';
import { setBlocked } from '@/lib/messages';

/** Blocks or unblocks the other person in a conversation. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  const body = await readBody<{ conversation: unknown; blocked: unknown }>(request);
  if (body instanceof NextResponse) return body;
  const { conversation, blocked } = body;
  if (typeof conversation !== 'string' || typeof blocked !== 'boolean') {
    return jsonError('Choose a conversation to block', 400);
  }
  try {
    await setBlocked(user.id, conversation, blocked);
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}
