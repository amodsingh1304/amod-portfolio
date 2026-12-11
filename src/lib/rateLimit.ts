// Fixed-window rate limiting. Uses Upstash Redis when configured, so limits hold
// across serverless instances; otherwise falls back to per-instance memory.

export type RateLimitResult = { limited: boolean; retryAfterSeconds: number };

const memory = new Map<string, { count: number; resetAt: number }>();
let lastSweep = 0;

function memoryLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  if (now - lastSweep > 60_000) {
    lastSweep = now;
    for (const [k, entry] of memory) if (entry.resetAt <= now) memory.delete(k);
  }

  let entry = memory.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + windowMs };
    memory.set(key, entry);
  }
  entry.count += 1;
  return {
    limited: entry.count > limit,
    retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
  };
}

function upstash(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/+$/, ''), token } : null;
}

async function redis(commands: (string | number)[][]): Promise<unknown[]> {
  const config = upstash()!;
  const response = await fetch(`${config.url}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Upstash responded ${response.status}`);
  const results = (await response.json()) as { result?: unknown; error?: string }[];
  return results.map((r) => {
    if (r.error) throw new Error(r.error);
    return r.result;
  });
}

export async function rateLimit(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
  if (upstash()) {
    const redisKey = `ratelimit:${key}`;
    try {
      const [, count, ttl] = await redis([
        ['SET', redisKey, 0, 'PX', windowMs, 'NX'],
        ['INCR', redisKey],
        ['PTTL', redisKey],
      ]);
      return {
        limited: Number(count) > limit,
        retryAfterSeconds: Math.max(1, Math.ceil(Number(ttl) / 1000)),
      };
    } catch (error) {
      console.error('Rate limit store unavailable, using memory:', (error as Error).message);
    }
  }
  return memoryLimit(key, limit, windowMs);
}

export async function resetRateLimit(key: string): Promise<void> {
  memory.delete(key);
  if (upstash()) {
    await redis([['DEL', `ratelimit:${key}`]]).catch(() => undefined);
  }
}

/**
 * The client's IP as seen by the nearest proxy. `x-real-ip` and the last
 * `x-forwarded-for` entry are set by the hosting proxy (Vercel, nginx); the
 * first entry is whatever the client sent and is not trusted.
 */
export function clientIp(request: Request): string {
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  const forwarded = request.headers.get('x-forwarded-for');
  const last = forwarded?.split(',').pop()?.trim();
  return last || 'unknown';
}
