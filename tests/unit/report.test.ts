import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sendMail = vi.fn(async (_mail: Record<string, unknown>) => undefined);
vi.mock('nodemailer', () => ({ default: { createTransport: () => ({ sendMail }) } }));
vi.mock('@/lib/portfolios', async (original) => ({
  ...(await original<typeof import('@/lib/portfolios')>()),
  getPublishedPortfolio: async (username: string) => (username === 'priya' ? { username } : null),
}));

const { POST } = await import('@/app/api/report/route');
let visitor = 0;
const send = (body: object, ip = `10.0.0.${(visitor += 1)}`) =>
  POST(
    new NextRequest('http://localhost/api/report', {
      method: 'POST',
      headers: { 'x-real-ip': ip },
      body: JSON.stringify(body),
    }),
  );
const report = { reason: 'fake', profile: 'Priya', details: 'Not the real person.', email: '' };

describe('reports', () => {
  beforeEach(() => {
    sendMail.mockClear();
    vi.stubEnv('SMTP_PASS', 'test-only');
    vi.stubEnv('SMTP_USER', 'site@example.com');
    vi.stubEnv('REPORT_EMAIL', '');
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://site.example');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('emails the site owner, never the profile owner', async () => {
    expect((await send({ ...report, email: 'visitor@example.com' })).status).toBe(200);
    expect(sendMail).toHaveBeenCalledOnce();
    const mail = sendMail.mock.calls[0][0];
    expect(mail).toMatchObject({ to: 'site@example.com', replyTo: 'visitor@example.com' });
    expect(mail.subject).toContain('/priya');
    expect(mail.text).toContain('https://site.example/priya');
    expect(mail.text).toContain('Not the real person.');
    expect(mail).not.toHaveProperty('html');
  });

  it('can go to a separate address', async () => {
    vi.stubEnv('REPORT_EMAIL', 'reports@example.com');
    await send(report);
    expect(sendMail.mock.calls[0][0]).toMatchObject({ to: 'reports@example.com' });
  });

  it('refuses incomplete reports and unknown profiles', async () => {
    for (const [change, status] of [
      [{ reason: 'nonsense' }, 400],
      [{ profile: '' }, 400],
      [{ profile: 'nobody-here' }, 404],
      [{ details: '  ' }, 400],
      [{ email: 'not an email' }, 400],
      [{ reason: 'delete', profile: '' }, 400],
    ] as const) {
      expect((await send({ ...report, ...change })).status, JSON.stringify(change)).toBe(status);
    }
    expect(sendMail).not.toHaveBeenCalled();
  });

  it('takes account questions without a profile, and warns to check who is asking', async () => {
    const question = { reason: 'delete', details: 'Please delete it.', email: 'me@example.com' };
    expect((await send(question)).status).toBe(200);
    expect(sendMail.mock.calls[0][0].text).toContain('write to its login email');
  });

  it('ignores bots and stops floods', async () => {
    expect((await send({ ...report, website: 'spam' })).status).toBe(200);
    expect(sendMail).not.toHaveBeenCalled();
    for (let i = 0; i < 5; i += 1) await send(report, '10.9.9.9');
    expect((await send(report, '10.9.9.9')).status).toBe(429);
  });
});
