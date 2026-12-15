import type { DocumentRef, PortfolioContent } from '@/lib/content/schema';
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

export async function saveContentRequest(content: PortfolioContent): Promise<PortfolioContent> {
  const response = await fetch('/api/content', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(content),
  });
  if (!response.ok) throw await errorFrom(response, 'Failed to save content');
  return ((await response.json()) as { content: PortfolioContent }).content;
}

export async function uploadRequest(kind: UploadKind, file: File): Promise<DocumentRef> {
  const rules = UPLOAD_RULES[kind];
  if (file.size > rules.maxBytes) throw new Error(`File must be ${formatBytes(rules.maxBytes)} or smaller`);

  // Check the file's real type up front so the admin gets an instant answer.
  const type = detectFileType(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  if (!type || !(rules.types as readonly string[]).includes(type)) {
    throw new Error(`Only ${rules.types.join(', ').toUpperCase()} files are allowed`);
  }

  const form = new FormData();
  form.append('file', file);
  const response = await fetch(`/api/uploads?kind=${kind}`, { method: 'POST', body: form });
  if (!response.ok) throw await errorFrom(response, 'Upload failed');
  return (await response.json()) as DocumentRef;
}

export type PostResult = { ok: boolean; status: number; error: string };

/** POSTs JSON and returns the server's error message on failure, ready to show. */
export async function postJson(url: string, body: unknown): Promise<PostResult> {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (response.ok) return { ok: true, status: response.status, error: '' };
    const data = (await response.json().catch(() => null)) as ErrorBody | null;
    return {
      ok: false,
      status: response.status,
      error: data?.error || 'Something went wrong. Please try again.',
    };
  } catch {
    return { ok: false, status: 0, error: 'Network error. Please try again.' };
  }
}

export async function logoutRequest(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST' });
}
