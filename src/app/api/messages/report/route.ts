import { NextResponse, type NextRequest } from 'next/server';
import { errorResponse, readBody, requireUser } from '@/lib/authApi';
import { NO_STORE, isSameOrigin, jsonError, tooManyRequests } from '@/lib/http';
import { MESSAGE_LIMITS } from '@/lib/constants';
import { reportRecipient, sendConversationReport } from '@/lib/mailer';
import { conversationForReport } from '@/lib/messages';
import { rateLimit } from '@/lib/rateLimit';

/** Emails the latest messages of a conversation to the people who run the site. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  const body = await readBody<{ conversation: unknown; details: unknown }>(request, 32 * 1024);
  if (body instanceof NextResponse) return body;
  const details = typeof body.details === 'string' ? body.details.trim() : '';
  if (typeof body.conversation !== 'string') return jsonError('Choose a conversation to report', 400);
  if (!details) return jsonError('Tell us what is wrong', 400);
  if (details.length > MESSAGE_LIMITS.body) {
    return jsonError(`Use ${MESSAGE_LIMITS.body} characters or fewer`, 400);
  }
  const limit = await rateLimit(`message-report:${user.id}`, 5, 60 * 60 * 1000);
  if (limit.limited) return tooManyRequests('Too many reports. Please try again later.', limit);

  try {
    const report = await conversationForReport(user.id, body.conversation);
    const recipient = reportRecipient();
    if (!recipient) {
      console.error('A report could not be sent: needs SMTP settings.');
      return jsonError('Reports cannot be sent right now. Please try again later.', 503);
    }
    await sendConversationReport(recipient, { ...report, details, email: user.email ?? '' });
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}
