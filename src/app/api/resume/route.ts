import { NextResponse, type NextRequest } from 'next/server';
import { isAiConfigured } from '@/lib/ai';
import { errorResponse, readBody, requireUser } from '@/lib/authApi';
import { HttpError, NO_STORE, isSameOrigin, jsonError, tooManyRequests } from '@/lib/http';
import { rateLimit } from '@/lib/rateLimit';
import { readResume } from '@/lib/resume';
import { downloadOwnFile } from '@/lib/storage';

export const maxDuration = 60;

const READS_PER_DAY = 5;

/** Reads the user's uploaded resume and returns the details found. It changes nothing. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  if (!isAiConfigured()) return jsonError('This is not available on this site right now.', 503);

  const limit = await rateLimit(`resume:${user.id}`, 15, 10 * 60 * 1000);
  if (limit.limited) return tooManyRequests('Too many tries. Try again in a few minutes.', limit);

  const body = await readBody<{ url: unknown }>(request, 4096);
  if (body instanceof NextResponse) return body;

  try {
    const file = typeof body.url === 'string' ? await downloadOwnFile('resume', body.url, user.id) : null;
    if (!file) return jsonError('Upload your resume here first, then try again.', 400);
    const result = await readResume(file, async () => {
      // Counted only now, so a PDF that cannot be read does not use up a try.
      const daily = await rateLimit(`resume-ai:${user.id}`, READS_PER_DAY, 24 * 60 * 60 * 1000);
      if (daily.limited) {
        throw new HttpError(429, `You can do this ${READS_PER_DAY} times a day. Try again tomorrow.`);
      }
    });
    return NextResponse.json(result, { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}
