import { NextResponse, type NextRequest } from 'next/server';
import { errorResponse, readBody } from '@/lib/authApi';
import { NO_STORE, isSameOrigin, jsonError, tooManyRequests } from '@/lib/http';
import { reportRecipient, sendReport } from '@/lib/mailer';
import { getPublishedPortfolio } from '@/lib/portfolios';
import { clientIp, rateLimit } from '@/lib/rateLimit';
import { reportSchema } from '@/lib/report';

const HOUR_MS = 60 * 60 * 1000;

/** Emails a report about a profile, or a question about an account, to the people who run the site. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);

  const body = await readBody<Record<string, unknown>>(request, 32 * 1024);
  if (body instanceof NextResponse) return body;
  // Hidden "website" field: people never see it, simple bots fill it in.
  if (body.website) return NextResponse.json({ success: true }, { headers: NO_STORE });

  const parsed = reportSchema.safeParse(body);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? 'Invalid report', 400);
  const report = parsed.data;

  // Per visitor, and per profile, so nobody can bury the inbox in reports about one person.
  const limits: [string, number][] = [[`report:${clientIp(request)}`, 5]];
  if (report.reason.aboutProfile) limits.push([`report-of:${report.profile}`, 20]);
  for (const [key, max] of limits) {
    const limit = await rateLimit(key, max, HOUR_MS);
    if (limit.limited) return tooManyRequests('Too many reports. Please try again later.', limit);
  }

  try {
    if (report.reason.aboutProfile && !(await getPublishedPortfolio(report.profile))) {
      return jsonError('There is no published profile with that username', 404);
    }
    const recipient = reportRecipient();
    if (!recipient) {
      console.error('A report could not be sent: needs SMTP settings.');
      return jsonError('Reports cannot be sent right now. Please try again later.', 503);
    }
    await sendReport(recipient, report);
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}
