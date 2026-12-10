// In-memory limiter. Each server instance keeps its own counts, so on
// serverless hosting this slows abuse down but is not a hard cap.
import type { NextRequest } from 'next/server';

const hits = new Map<string, { count: number; resetAt: number }>();

export function clientIp(request: NextRequest): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
}

export function isRateLimited(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  hits.forEach((entry, k) => {
    if (entry.resetAt <= now) hits.delete(k);
  });

  const entry = hits.get(key) || { count: 0, resetAt: now + windowMs };
  entry.count += 1;
  hits.set(key, entry);
  return entry.count > limit;
}

export function clearRateLimit(key: string): void {
  hits.delete(key);
}
