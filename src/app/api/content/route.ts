import { revalidatePath } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { describeIssues, parseContent, type PortfolioContent } from '@/lib/content/schema';
import { StorageNotConfiguredError, readContent, referencedFiles, saveContent } from '@/lib/content/store';
import { HttpError, NO_STORE, isSameOrigin, jsonError, readJson } from '@/lib/http';
import { hasAdminSession } from '@/lib/auth/admin';
import { deleteFiles } from '@/lib/storage';

const MAX_BODY_BYTES = 1024 * 1024;

export async function PUT(request: NextRequest) {
  if (!(await hasAdminSession(request.cookies))) return jsonError('Unauthorized', 401);
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);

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

  // Read what was published before, to delete only files this save stops using.
  const previous: PortfolioContent | null = await readContent().catch(() => null);

  try {
    await saveContent(content);
  } catch (error) {
    if (error instanceof StorageNotConfiguredError) return jsonError(error.message, 503);
    console.error('Content save failed:', error);
    return jsonError('Could not save content. Please try again.', 500);
  }

  if (previous) {
    const stillUsed = new Set(referencedFiles(content));
    await deleteFiles(referencedFiles(previous).filter((url) => !stillUsed.has(url)));
  }

  // Rebuild the statically generated pages (home, sitemap, social image) with the new content.
  revalidatePath('/', 'layout');

  return NextResponse.json({ success: true, content }, { headers: NO_STORE });
}
