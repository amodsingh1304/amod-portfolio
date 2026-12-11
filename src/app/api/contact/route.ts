import { NextResponse, type NextRequest } from 'next/server';
import { contactMessageSchema } from '@/lib/contact';
import { readContent } from '@/lib/content/store';
import { HttpError, NO_STORE, isSameOrigin, jsonError, readJson, tooManyRequests } from '@/lib/http';
import { isMailConfigured, sendContactMessage } from '@/lib/mailer';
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

  const parsed = contactMessageSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? 'Invalid message', 400);

  const limit = await rateLimit(`contact:${clientIp(request)}`, 5, 60 * 60 * 1000);
  if (limit.limited) return tooManyRequests('Too many messages. Please try again later.', limit);

  try {
    const recipient = (await readContent()).contact.email;
    if (!recipient || !isMailConfigured()) {
      console.error('Contact form is not configured: set a contact email in admin and SMTP_PASS.');
      return jsonError(UNAVAILABLE, 503);
    }

    await sendContactMessage(recipient, parsed.data);
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  } catch (error) {
    console.error('Contact form error:', error);
    return jsonError('Your message could not be sent. Please try again in a moment.', 502);
  }
}
