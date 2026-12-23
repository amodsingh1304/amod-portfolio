import { NextResponse, type NextRequest } from 'next/server';
import { errorResponse, readBody, requireUser } from '@/lib/authApi';
import { VERSION_HEADER } from '@/lib/constants';
import { referencedFiles, starterContent } from '@/lib/content/defaults';
import { CATEGORY_IDS, describeIssues, parseContent } from '@/lib/content/schema';
import { HttpError, NO_STORE, isSameOrigin, jsonError, readJson, tooManyRequests } from '@/lib/http';
import { createPortfolio, isUsernameTaken, savePortfolioContent } from '@/lib/portfolios';
import { rateLimit } from '@/lib/rateLimit';
import { revalidatePortfolios } from '@/lib/revalidate';
import { deleteFiles, pruneUnusedFiles } from '@/lib/storage';
import { normalizeUsername, usernameProblem } from '@/lib/username';

const MAX_BODY_BYTES = 1024 * 1024;

/** Creates the signed-in user's portfolio with the username, name and category they chose. */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);
  const user = await requireUser();
  if (user instanceof NextResponse) return user;

  const body = await readBody<{
    username: unknown;
    name: unknown;
    category: unknown;
    title: unknown;
  }>(request);
  if (body instanceof NextResponse) return body;
  const username = typeof body.username === 'string' ? normalizeUsername(body.username) : '';
  const problem = usernameProblem(username);
  if (problem) return jsonError(problem, 400);
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name) return jsonError('Enter your name', 400);
  if (name.length > 100) return jsonError('Your name must be 100 characters or fewer', 400);

  const category = CATEGORY_IDS.find((id) => id === body.category);
  if (!category) return jsonError('Choose what you do', 400);
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  if (title.length > 200) return jsonError('Your job title must be 200 characters or fewer', 400);

  try {
    if (await isUsernameTaken(username)) {
      return jsonError('That username is taken. Please choose another', 409);
    }
    const portfolio = await createPortfolio(user.id, username, starterContent(name, category, title));
    return NextResponse.json({ success: true, username: portfolio.username }, { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}

/** Saves the signed-in user's content. Published portfolios update right away. */
export async function PUT(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);
  const user = await requireUser();
  if (user instanceof NextResponse) return user;

  const limit = await rateLimit(`save:${user.id}`, 60, 10 * 60 * 1000);
  if (limit.limited) return tooManyRequests('Too many saves. Try again in a few minutes.', limit);

  let body: unknown;
  try {
    body = await readJson(request, MAX_BODY_BYTES);
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.message, error.status);
    throw error;
  }

  const parsed = parseContent(body);
  if (!parsed.success) {
    return jsonError('Some fields are invalid', 400, { issues: describeIssues(parsed.error) });
  }
  const content = parsed.data;

  try {
    // The version the editor started from, so a stale tab cannot overwrite newer work.
    const baseVersion = request.headers.get(VERSION_HEADER);
    const { previous, username, version } = await savePortfolioContent(user.id, content, baseVersion);

    // Delete this user's files that the content no longer uses.
    const stillUsed = new Set(referencedFiles(content));
    await deleteFiles(
      referencedFiles(previous).filter((url) => !stillUsed.has(url)),
      user.id,
    );
    // And older uploads that were never saved into the portfolio.
    await pruneUnusedFiles(user.id, [...stillUsed]);

    revalidatePortfolios(username);
    return NextResponse.json({ success: true, content, version }, { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}
