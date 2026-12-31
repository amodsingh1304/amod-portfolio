import type { ResumeDetails } from '@/lib/content/resumeImport';
import type { DocumentRef, PortfolioContent } from '@/lib/content/schema';
import { MAX_ORIGINAL_BYTES, shrinkImage } from '@/components/admin/shrinkImage';
import { VERSION_HEADER } from '@/lib/constants';
import { detectFileType } from '@/lib/fileType';
import { UPLOAD_RULES, formatBytes, type UploadKind } from '@/lib/uploads';

/** The session expired or was never valid. */
export class UnauthorizedError extends Error {
  override name = 'UnauthorizedError';
}

type ErrorBody = { error?: string; issues?: string[] };

async function errorFrom(response: Response, fallback: string): Promise<Error> {
  if (response.status === 401) return new UnauthorizedError('Your session has ended. Please log in again.');
  const body = (await response.json().catch(() => null)) as ErrorBody | null;
  const details = body?.issues?.length ? `: ${body.issues.join('; ')}` : '';
  return new Error(`${body?.error || fallback}${details}`);
}

/** Saves content made from `version`; resolves to what was stored and the new version. */
export async function saveContentRequest(
  content: PortfolioContent,
  version: string,
): Promise<{ content: PortfolioContent; version: string }> {
  const response = await fetch('/api/portfolio', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', [VERSION_HEADER]: version },
    body: JSON.stringify(content),
  });
  if (!response.ok) throw await errorFrom(response, 'Failed to save content');
  return (await response.json()) as { content: PortfolioContent; version: string };
}

export async function uploadRequest(kind: UploadKind, file: File): Promise<DocumentRef> {
  const rules = UPLOAD_RULES[kind];
  const isImage = kind === 'image';
  // Photos are made smaller below, so a big one straight from a phone is fine.
  const limit = isImage ? MAX_ORIGINAL_BYTES : rules.maxBytes;
  if (file.size > limit) throw new Error(`File must be ${formatBytes(limit)} or smaller`);

  // Check the file's real type up front so the admin gets an instant answer.
  const type = detectFileType(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  if (!type || !(rules.types as readonly string[]).includes(type)) {
    throw new Error(`Only ${rules.types.join(', ').toUpperCase()} files are allowed`);
  }

  const ready = isImage ? await shrinkImage(file) : file;
  if (ready.size > rules.maxBytes) throw new Error(`File must be ${formatBytes(rules.maxBytes)} or smaller`);

  const form = new FormData();
  form.append('file', ready);
  const response = await fetch(`/api/uploads?kind=${kind}`, { method: 'POST', body: form });
  if (!response.ok) throw await errorFrom(response, 'Upload failed');
  return (await response.json()) as DocumentRef;
}

/** Has the server read an uploaded resume. Nothing is changed by it. */
export async function readResumeRequest(
  url: string,
): Promise<{ details: ResumeDetails; shortened: boolean }> {
  const result = await postJson('/api/resume', { url });
  if (result.status === 401) throw new UnauthorizedError(result.error);
  if (!result.ok) throw new Error(result.error);
  return result.data as { details: ResumeDetails; shortened: boolean };
}

export type PostResult = { ok: boolean; status: number; error: string; data: Record<string, unknown> };

/**
 * Sends JSON (POST by default) and returns the body, or the server's error message ready to show.
 * `version` is the portfolio version the page is showing, for changes to the portfolio.
 */
export async function postJson(
  url: string,
  body: unknown,
  { method = 'POST', version }: { method?: string; version?: string } = {},
): Promise<PostResult> {
  try {
    const response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json', ...(version ? { [VERSION_HEADER]: version } : {}) },
      body: JSON.stringify(body),
    });
    const data = ((await response.json().catch(() => null)) ?? {}) as Record<string, unknown> & ErrorBody;
    if (response.ok) return { ok: true, status: response.status, error: '', data };
    return {
      ok: false,
      status: response.status,
      error: data.error || 'Something went wrong. Please try again.',
      data,
    };
  } catch {
    return { ok: false, status: 0, error: 'Network error. Please try again.', data: {} };
  }
}

/** Shows or hides the portfolio as it was at `version`; resolves to the new version. */
export async function publishRequest(published: boolean, version: string): Promise<string> {
  const result = await postJson('/api/portfolio/publish', { published }, { version });
  if (result.status === 401) throw new UnauthorizedError('Your session has ended. Please log in again.');
  if (!result.ok) throw new Error(result.error);
  return String(result.data.version);
}

export async function logoutRequest(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST' });
}
