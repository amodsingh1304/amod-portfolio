import { NextResponse, type NextRequest } from 'next/server';
import { contactMessageSchema } from '@/lib/contact';
import { HttpError, NO_STORE, isSameOrigin, jsonError, readJson, tooManyRequests } from '@/lib/http';
import { isMailConfigured, sendContactMessage } from '@/lib/mailer';
import { getOwnerEmail, getPublishedPortfolio } from '@/lib/portfolios';
import { clientIp, rateLimit } from '@/lib/rateLimit';

const UNAVAILABLE = 'The contact form is unavailable right now. Please reach out by email or LinkedIn.';

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);

  let body: unknown;
  try {
    body = await readJson(request, 16 * 1024);
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.message, error.status);
    throw error;
  }

  // Hidden "website" field: people never see it, simple bots fill it in.
  if ((body as { website?: unknown } | null)?.website) {
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  }

  // Which portfolio's owner the message is for. Their address never reaches the browser.
  const username = (body as { username?: unknown } | null)?.username;
  if (typeof username !== 'string' || !username) return jsonError('Unknown portfolio', 400);

  const parsed = contactMessageSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? 'Invalid message', 400);

  // Per visitor, and per portfolio, so one inbox cannot be flooded from many addresses.
  for (const [key, max] of [
    [`contact:${clientIp(request)}`, 5] as const,
    [`contact-to:${username}`, 30] as const,
  ]) {
    const limit = await rateLimit(key, max, 60 * 60 * 1000);
    if (limit.limited) return tooManyRequests('Too many messages. Please try again later.', limit);
  }

  try {
    const portfolio = await getPublishedPortfolio(username);
    if (!portfolio?.content.settings.showContact || !isMailConfigured()) {
      if (portfolio) console.error(`Contact form for "${username}" is unavailable: needs SMTP settings.`);
      return jsonError(UNAVAILABLE, 503);
    }
    const recipient = await getOwnerEmail(portfolio.userId);
    if (!recipient) return jsonError(UNAVAILABLE, 503);

    await sendContactMessage(recipient, parsed.data);
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  } catch (error) {
    console.error('Contact form error:', error);
    return jsonError('Your message could not be sent. Please try again in a moment.', 502);
  }
}
