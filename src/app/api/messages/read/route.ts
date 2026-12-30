import { NextResponse, type NextRequest } from 'next/server';
import { errorResponse, readBody, requireUser } from '@/lib/authApi';
import { NO_STORE, isSameOrigin, jsonError } from '@/lib/http';
import { markRead } from '@/lib/messages';

/** Marks a conversation as read, up to the last message the person has on screen. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  const body = await readBody<{ conversation: unknown; upTo: unknown }>(request);
  if (body instanceof NextResponse) return body;
  const { conversation, upTo } = body;
  if (typeof conversation !== 'string' || !Number.isSafeInteger(upTo) || (upTo as number) < 0) {
    return jsonError('Unknown message', 400);
  }
  try {
    await markRead(user.id, conversation, upTo as number);
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}
