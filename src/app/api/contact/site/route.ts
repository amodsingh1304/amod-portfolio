import { NextResponse, type NextRequest } from 'next/server';
import { readBody } from '@/lib/authApi';
import { siteMessageSchema } from '@/lib/contact';
import { NO_STORE, isSameOrigin, jsonError, tooManyRequests } from '@/lib/http';
import { reportRecipient, sendSiteMessage } from '@/lib/mailer';
import { clientIp, rateLimit } from '@/lib/rateLimit';

const HOUR_MS = 60 * 60 * 1000;

/** Emails a message from the Contact us page to the people who run the site. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);

  const body = await readBody<Record<string, unknown>>(request, 32 * 1024);
  if (body instanceof NextResponse) return body;
  // Hidden "website" field: people never see it, simple bots fill it in.
  if (body.website) return NextResponse.json({ success: true }, { headers: NO_STORE });

  const parsed = siteMessageSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? 'Invalid message', 400);

  // Per visitor, and in all, so the mailbox that also sends login codes is not used up.
  for (const [key, max] of [
    [`site-contact:${clientIp(request)}`, 5] as const,
    ['site-contact', 40] as const,
  ]) {
    const limit = await rateLimit(key, max, HOUR_MS);
    if (limit.limited) return tooManyRequests('Too many messages. Please try again later.', limit);
  }

  const recipient = reportRecipient();
  if (!recipient) {
    console.error('A contact message could not be sent: needs SMTP settings.');
    return jsonError('Messages cannot be sent right now. Please try again later.', 503);
  }
  try {
    await sendSiteMessage(recipient, parsed.data);
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  } catch (error) {
    console.error('Contact message error:', error);
    return jsonError('Your message could not be sent. Please try again in a moment.', 502);
  }
}
