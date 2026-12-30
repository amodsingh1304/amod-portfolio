import { NextResponse, type NextRequest } from 'next/server';
import { errorResponse, readBody, requireUser } from '@/lib/authApi';
import { MESSAGE_LIMITS } from '@/lib/constants';
import { NO_STORE, isSameOrigin, jsonError, tooManyRequests } from '@/lib/http';
import { deleteMessage, sendMessage } from '@/lib/messages';
import { rateLimit } from '@/lib/rateLimit';

/** Sends a private message: in a `conversation`, or a first one `to` a username. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  const limit = await rateLimit(`message:${user.id}`, 40, 10 * 60 * 1000);
  if (limit.limited) return tooManyRequests('Too many messages. Try again in a few minutes.', limit);

  const body = await readBody<{ conversation: unknown; to: unknown; body: unknown; replyTo: unknown }>(
    request,
    32 * 1024,
  );
  if (body instanceof NextResponse) return body;
  const text = typeof body.body === 'string' ? body.body.trim() : '';
  if (!text) return jsonError('Write a message first', 400);
  if (text.length > MESSAGE_LIMITS.body) {
    return jsonError(`Use ${MESSAGE_LIMITS.body} characters or fewer`, 400);
  }
  const target =
    typeof body.conversation === 'string'
      ? { conversation: body.conversation }
      : typeof body.to === 'string'
        ? { username: body.to }
        : null;
  if (!target) return jsonError('Choose who to write to', 400);
  const replyTo = body.replyTo ?? null;
  if (replyTo !== null && !Number.isSafeInteger(replyTo)) return jsonError('Unknown message', 400);

  try {
    const conversationId = await sendMessage(user.id, target, text, replyTo as number | null);
    return NextResponse.json({ success: true, conversation: conversationId }, { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}

/** Deletes a message: a sent one for both people, a received one only for the signed-in user. */
export async function DELETE(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  const body = await readBody<{ conversation: unknown; message: unknown }>(request);
  if (body instanceof NextResponse) return body;
  const { conversation, message } = body;
  if (typeof conversation !== 'string' || !Number.isSafeInteger(message)) {
    return jsonError('Choose a message to delete', 400);
  }
  try {
    await deleteMessage(user.id, conversation, message as number);
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}
