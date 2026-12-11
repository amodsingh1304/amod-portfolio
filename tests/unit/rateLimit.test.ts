import { afterEach, describe, expect, it, vi } from 'vitest';
import { clientIp, rateLimit, resetRateLimit } from '@/lib/rateLimit';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('rateLimit (in memory)', () => {
  it('allows up to the limit, then blocks until the window ends', async () => {
    vi.useFakeTimers();
    const key = `test:${Math.random()}`;

    for (let i = 0; i < 3; i++) expect((await rateLimit(key, 3, 60_000)).limited).toBe(false);
    const blocked = await rateLimit(key, 3, 60_000);
    expect(blocked.limited).toBe(true);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    expect(blocked.retryAfterSeconds).toBeLessThanOrEqual(60);

    vi.advanceTimersByTime(60_001);
    expect((await rateLimit(key, 3, 60_000)).limited).toBe(false);
  });

  it('keeps keys independent and can be reset', async () => {
    const a = `a:${Math.random()}`;
    const b = `b:${Math.random()}`;
    await rateLimit(a, 1, 60_000);
    expect((await rateLimit(a, 1, 60_000)).limited).toBe(true);
    expect((await rateLimit(b, 1, 60_000)).limited).toBe(false);

    await resetRateLimit(a);
    expect((await rateLimit(a, 1, 60_000)).limited).toBe(false);
  });
});

describe('rateLimit (Upstash)', () => {
  it('uses the shared store when configured', async () => {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://redis.example');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'token');
    const fetchMock = vi.fn(async () => Response.json([{ result: 'OK' }, { result: 6 }, { result: 30_000 }]));
    vi.stubGlobal('fetch', fetchMock);

    const result = await rateLimit('shared', 5, 60_000);
    expect(result).toEqual({ limited: true, retryAfterSeconds: 30 });
    expect(fetchMock).toHaveBeenCalledWith(
      'https://redis.example/pipeline',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('falls back to memory when the store is down', async () => {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://redis.example');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'token');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('down', { status: 503 })),
    );
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect((await rateLimit(`fallback:${Math.random()}`, 1, 60_000)).limited).toBe(false);
  });
});

describe('clientIp', () => {
  const request = (headers: Record<string, string>) => new Request('https://site.example', { headers });

  it('prefers the proxy-set x-real-ip', () => {
    expect(clientIp(request({ 'x-real-ip': '1.1.1.1', 'x-forwarded-for': '9.9.9.9, 2.2.2.2' }))).toBe(
      '1.1.1.1',
    );
  });

  it('uses the last x-forwarded-for hop, not the client-supplied first one', () => {
    expect(clientIp(request({ 'x-forwarded-for': '6.6.6.6, 2.2.2.2' }))).toBe('2.2.2.2');
  });

  it('falls back to "unknown"', () => {
    expect(clientIp(request({}))).toBe('unknown');
  });
});
