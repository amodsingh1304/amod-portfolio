import { NextResponse, type NextRequest } from 'next/server';
import { errorResponse, readBody, requireUser } from '@/lib/authApi';
import { VERSION_HEADER } from '@/lib/constants';
import { NO_STORE, isSameOrigin, jsonError } from '@/lib/http';
import { setPublished } from '@/lib/portfolios';
import { revalidatePortfolios } from '@/lib/revalidate';

/** Shows or hides the signed-in user's portfolio at /username. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);
  const user = await requireUser();
  if (user instanceof NextResponse) return user;

  const body = await readBody<{ published: unknown }>(request);
  if (body instanceof NextResponse) return body;
  if (typeof body.published !== 'boolean') return jsonError('published must be true or false', 400);

  try {
    const { username, version } = await setPublished(
      user.id,
      body.published,
      request.headers.get(VERSION_HEADER),
    );
    revalidatePortfolios(username);
    return NextResponse.json({ success: true, published: body.published, version }, { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}
