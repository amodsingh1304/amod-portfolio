import { NextResponse } from 'next/server';
import type { RateLimitResult } from '@/lib/rateLimit';

export const NO_STORE = { 'Cache-Control': 'no-store' } as const;

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function jsonError(message: string, status: number, extra?: Record<string, unknown>): NextResponse {
  return NextResponse.json({ error: message, ...extra }, { status, headers: NO_STORE });
}

export function tooManyRequests(message: string, limit: RateLimitResult): NextResponse {
  const response = jsonError(message, 429);
  response.headers.set('Retry-After', String(limit.retryAfterSeconds));
  return response;
}

/** Reads a JSON body, refusing bodies larger than `maxBytes`. */
export async function readJson(request: Request, maxBytes: number): Promise<unknown> {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > maxBytes) throw new HttpError(413, 'Request is too large');

  const body = await request.text();
  if (Buffer.byteLength(body) > maxBytes) throw new HttpError(413, 'Request is too large');

  try {
    return JSON.parse(body);
  } catch {
    throw new HttpError(400, 'Request body must be JSON');
  }
}

/**
 * Rejects cross-site requests to state-changing endpoints. Browsers always
 * send Origin on POST/PUT; requests without it (curl) carry no victim cookies.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;

  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
