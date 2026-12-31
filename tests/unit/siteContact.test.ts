import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sendMail = vi.fn(async (_mail: Record<string, unknown>) => undefined);
vi.mock('nodemailer', () => ({ default: { createTransport: () => ({ sendMail }) } }));

const { POST } = await import('@/app/api/contact/site/route');
let visitor = 0;
const send = (body: object, ip = `10.1.0.${(visitor += 1)}`) =>
  POST(
    new NextRequest('http://localhost/api/contact/site', {
      method: 'POST',
      headers: { 'x-real-ip': ip },
      body: JSON.stringify(body),
    }),
  );
const message = { name: 'Ravi', email: 'ravi@example.com', phone: '+91 98765 43210', message: 'Hello there' };

describe('messages to the site', () => {
  beforeEach(() => {
    sendMail.mockClear();
    vi.stubEnv('SMTP_PASS', 'test-only');
    vi.stubEnv('SMTP_USER', 'site@example.com');
    vi.stubEnv('REPORT_EMAIL', '');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('reach the site owner with every detail, and a reply goes to the visitor', async () => {
    expect((await send(message)).status).toBe(200);
    const mail = sendMail.mock.calls[0][0];
    expect(mail).toMatchObject({ to: 'site@example.com', replyTo: 'ravi@example.com' });
    for (const detail of Object.values(message)) expect(mail.text).toContain(detail);
    expect(mail).not.toHaveProperty('html');
  });

  it('need no phone number, but a given one must be real', async () => {
    expect((await send({ ...message, phone: '' })).status).toBe(200);
    expect(sendMail.mock.calls[0][0].text).toContain('Phone: not given');
    for (const phone of ['call me', '123', '1'.repeat(20)]) {
      expect((await send({ ...message, phone })).status, phone).toBe(400);
    }
  });

  it('must be complete, and cannot add mail headers', async () => {
    for (const change of [{ name: ' ' }, { email: 'nope' }, { message: '' }]) {
      expect((await send({ ...message, ...change })).status, JSON.stringify(change)).toBe(400);
    }
    expect(sendMail).not.toHaveBeenCalled();
    await send({ ...message, name: 'Ravi\r\nBcc: all@example.com' });
    expect(sendMail.mock.calls[0][0].subject).not.toMatch(/[\r\n]/);
  });

  it('ignore bots and stop floods', async () => {
    expect((await send({ ...message, website: 'spam' })).status).toBe(200);
    expect(sendMail).not.toHaveBeenCalled();
    for (let i = 0; i < 5; i += 1) await send(message, '10.9.9.8');
    expect((await send(message, '10.9.9.8')).status).toBe(429);
  });
});
