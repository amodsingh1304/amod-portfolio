import { spawn, type ChildProcess } from 'node:child_process';
import { NextRequest } from 'next/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// The real routes and database client, against the tests' stand-in database.

const PORT = 3199;
let database: ChildProcess;
let me = 'owner';
const mails: Record<string, unknown>[] = [];

vi.mock('nodemailer', () => ({
  default: { createTransport: () => ({ sendMail: async (mail: never) => void mails.push(mail) }) },
}));
vi.mock('@/lib/supabase/auth', async (original) => ({
  ...(await original<typeof import('@/lib/supabase/auth')>()),
  getCurrentUser: async () => (me ? { id: me, email: `${me}@example.com` } : null),
}));
vi.mock('@/lib/revalidate', () => ({ revalidatePortfolios: () => undefined }));

type Handler = (request: NextRequest) => Promise<Response>;
let routes: Record<'send' | 'remove' | 'read' | 'block' | 'settings' | 'report', Handler>;
let unread: () => Promise<Response>;
let lib: typeof import('@/lib/messages');

async function as(user: string, route: keyof typeof routes, body: object, headers = {}) {
  me = user;
  const response = await routes[route](
    new NextRequest('http://localhost/api/messages', {
      method: 'POST',
      body: JSON.stringify(body),
      headers,
    }),
  );
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}
const unreadOf = async (user: string) => {
  me = user;
  return ((await (await unread()).json()) as { unread: number }).unread;
};

beforeAll(async () => {
  vi.stubEnv('SUPABASE_URL', `http://localhost:${PORT}`);
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'test-only');
  vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
  vi.stubEnv('SMTP_PASS', 'test-only');
  vi.stubEnv('SMTP_USER', 'site@example.com');
  vi.stubEnv('REPORT_EMAIL', '');
  database = spawn(process.execPath, ['tests/stubs/supabase.mjs'], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: 'inherit',
  });
  await vi.waitFor(
    async () => expect((await fetch(`http://localhost:${PORT}/health`)).ok).toBe(true),
    10_000,
  );
  lib = await import('@/lib/messages');
  routes = {
    send: (await import('@/app/api/messages/route')).POST,
    remove: (await import('@/app/api/messages/route')).DELETE,
    read: (await import('@/app/api/messages/read/route')).POST,
    block: (await import('@/app/api/messages/block/route')).POST,
    settings: (await import('@/app/api/messages/settings/route')).POST,
    report: (await import('@/app/api/messages/report/route')).POST,
  };
  unread = (await import('@/app/api/messages/unread/route')).GET;
}, 20_000);
afterAll(() => {
  database.kill();
  vi.unstubAllEnvs();
});
beforeEach(() => void (mails.length = 0));

describe('private messages', () => {
  let id = '';

  it('reach the other person in their inbox, and nobody by email', async () => {
    const first = await as('owner', 'send', { to: 'test-person', body: 'A secret hello' });
    expect(first.status).toBe(200);
    id = String(first.body.conversation);
    expect((await as('owner', 'send', { conversation: id, body: 'And another' })).status).toBe(200);

    expect(mails).toHaveLength(0);

    expect(await unreadOf('test')).toBe(1);
    expect(await unreadOf('owner')).toBe(0);
    const seen = await lib.openConversation('test', id, 100);
    expect(seen.messages.map(({ body, mine }) => [body, mine])).toEqual([
      ['A secret hello', false],
      ['And another', false],
    ]);
    expect(JSON.stringify(seen)).not.toContain('example.com');
  });

  it('cannot be read, answered, marked, blocked or reported by a third person', async () => {
    await expect(lib.openConversation('hidden', id, 100)).rejects.toMatchObject({ status: 404 });
    expect(await lib.listConversations('hidden')).toEqual([]);
    expect(await unreadOf('hidden')).toBe(0);
    for (const [route, body] of [
      ['send', { body: 'Let me in' }],
      ['read', { upTo: 99 }],
      ['block', { blocked: true }],
      ['report', { details: 'Show me' }],
    ] as const) {
      const answer = await as('hidden', route, { ...body, conversation: id });
      expect(answer, route).toEqual({ status: 404, body: { error: 'Conversation not found' } });
    }
    expect(mails).toHaveLength(0);
    expect((await lib.openConversation('owner', id, 100)).messages).toHaveLength(2);
    expect(await unreadOf('test')).toBe(1);
  });

  it('are refused without a login, from another website, or with a made-up id', async () => {
    for (const route of ['send', 'read', 'block', 'settings', 'report'] as const) {
      expect((await as('', route, { conversation: id, body: 'x' })).status, route).toBe(401);
      const elsewhere = { origin: 'https://evil.example', host: 'localhost' };
      expect((await as('owner', route, { conversation: id, body: 'x' }, elsewhere)).status, route).toBe(403);
    }
    const trick = `${id},user_a.neq.x`;
    expect((await as('hidden', 'send', { conversation: trick, body: 'x' })).status).toBe(404);
  });

  it('are counted as read only by the person who read them', async () => {
    const { messages } = await lib.openConversation('test', id, 100);
    expect((await as('test', 'read', { conversation: id, upTo: messages.at(-1)!.id })).status).toBe(200);
    expect(await unreadOf('test')).toBe(0);
    await as('test', 'send', { conversation: id, body: 'Hello back' });
    expect(await unreadOf('owner')).toBe(1);
    // The same two people always share one conversation.
    const again = await as('owner', 'send', { to: 'test-person', body: 'Once more' });
    expect(again.body.conversation).toBe(id);
    expect(await lib.listConversations('owner')).toMatchObject([
      { id, preview: 'Once more', mine: true, person: { username: 'test-person' } },
    ]);
  });

  it('stop in both directions after a block', async () => {
    await as('test', 'block', { conversation: id, blocked: true });
    for (const user of ['owner', 'test']) {
      expect((await as(user, 'send', { conversation: id, body: 'x' })).status).toBe(403);
    }
    expect((await as('owner', 'send', { to: 'test-person', body: 'x' })).status).toBe(403);
    // Only the person who blocked can undo it, and the other is not told.
    expect((await lib.openConversation('owner', id, 100)).blocked).toBe(false);
    await as('owner', 'block', { conversation: id, blocked: false });
    expect((await as('owner', 'send', { conversation: id, body: 'x' })).status).toBe(403);
    await as('test', 'block', { conversation: id, blocked: false });
    expect((await as('owner', 'send', { conversation: id, body: 'Friends again' })).status).toBe(200);
  });

  it('have no button on the card of someone the reader blocked', async () => {
    const shown = ['test-person', 'hidden-name'];
    const conversation = String(
      (await as('owner', 'send', { to: 'hidden-name', body: 'Hi' })).body.conversation,
    );
    await as('owner', 'block', { conversation, blocked: true });
    expect([...(await lib.messageable('owner', shown))]).toEqual(['test-person']);
    await as('owner', 'block', { conversation, blocked: false });
    expect([...(await lib.messageable('owner', shown))]).toEqual(shown);
    // Being blocked is not given away.
    await as('hidden', 'block', { conversation, blocked: true });
    expect([...(await lib.messageable('owner', shown))]).toEqual(shown);
    await as('hidden', 'block', { conversation, blocked: false });
  });

  it('are not taken from new people by someone who switched them off', async () => {
    await as('test', 'settings', { accepts: false });
    expect(await lib.acceptsMessages('test')).toBe(false);
    const shown = ['test-person', 'hidden-name'];
    expect([...(await lib.messageable('owner', shown))]).toEqual(['hidden-name']);
    expect([...(await lib.messageable('hidden', shown))]).toEqual([]);
    expect([...(await lib.messageable('late', shown))]).toEqual([]);
    expect((await as('hidden', 'send', { to: 'test-person', body: 'Hi' })).status).toBe(403);
    expect((await as('owner', 'send', { conversation: id, body: 'Still fine' })).status).toBe(200);
    await as('test', 'settings', { accepts: true });
  });

  it('can only be started with someone else who has a published portfolio', async () => {
    for (const [user, to, status] of [
      ['test', 'owner', 404],
      ['test', 'nobody-here', 404],
      ['test', 'test-person', 400],
      ['late', 'test-person', 400],
    ] as const) {
      expect((await as(user, 'send', { to, body: 'Hi' })).status, `${user} to ${to}`).toBe(status);
    }
    expect((await as('owner', 'send', { conversation: id, body: '   ' })).status).toBe(400);
    expect((await as('owner', 'send', { conversation: id, body: 'x'.repeat(2001) })).status).toBe(400);
  });

  it('can be deleted for both people only by the person who sent them', async () => {
    const started = await as('outsider', 'send', { to: 'test-person', body: 'First' });
    const conversation = String(started.body.conversation);
    await as('test', 'send', { conversation, body: 'Answer' });
    await as('outsider', 'send', { conversation, body: 'Regret' });
    const [first, answer, regret] = (await lib.openConversation('outsider', conversation, 100)).messages;

    // Not from outside, and not through another conversation.
    for (const [user, body] of [
      ['hidden', { conversation, message: regret.id }],
      ['outsider', { conversation: id, message: regret.id }],
    ] as const) {
      expect((await as(user, 'remove', body)).status, user).toBe(404);
    }
    expect((await as('', 'remove', { conversation, message: regret.id })).status).toBe(401);
    expect((await as('outsider', 'remove', { conversation, message: 'x' })).status).toBe(400);
    expect((await lib.openConversation('test', conversation, 100)).messages).toHaveLength(3);

    const unreadBefore = await unreadOf('test');
    expect((await as('outsider', 'remove', { conversation, message: regret.id })).status).toBe(200);
    const left = (await lib.openConversation('test', conversation, 100)).messages;
    expect(left.map(({ body }) => body)).toEqual(['First', 'Answer']);
    // The list goes back to the message before it, and it no longer counts as unread.
    expect((await lib.listConversations('test'))[0]).toMatchObject({ id: conversation, preview: 'Answer' });
    expect(await unreadOf('test')).toBe(unreadBefore - 1);

    // With every message gone the conversation leaves the list, and can start again.
    await as('outsider', 'remove', { conversation, message: first.id });
    await as('test', 'remove', { conversation, message: answer.id });
    expect(await lib.listConversations('outsider')).toEqual([]);
    const again = await as('outsider', 'send', { to: 'test-person', body: 'Hello again' });
    expect(again.body.conversation).toBe(conversation);
    expect(await lib.listConversations('outsider')).toMatchObject([{ preview: 'Hello again' }]);
  });

  it('that were received can be deleted from the own inbox only', async () => {
    const conversation = (await lib.listConversations('outsider'))[0].id;
    const say = async (user: string, body: string, replyTo?: number) =>
      as(user, 'send', { conversation, body, replyTo });
    const bodies = async (user: string) =>
      (await lib.openConversation(user, conversation, 100)).messages.map(({ body }) => body);
    const preview = async (user: string) =>
      (await lib.listConversations(user)).find((row) => row.id === conversation)?.preview;
    await say('test', 'Mine');
    await say('outsider', 'Rude');
    const rude = (await lib.openConversation('test', conversation, 1)).messages[0].id;
    await say('outsider', 'Quoting', rude);
    const quoting = (await lib.openConversation('test', conversation, 1)).messages[0].id;

    const unreadBefore = await unreadOf('test');
    expect((await as('test', 'remove', { conversation, message: rude })).status).toBe(200);
    expect((await as('test', 'remove', { conversation, message: quoting })).status).toBe(200);
    expect(await bodies('test')).toEqual(['Hello again', 'Mine']);
    expect(await preview('test')).toBe('Mine');
    expect(await unreadOf('test')).toBe(unreadBefore - 1);
    // The sender keeps everything, and it cannot be quoted by the one who deleted it.
    expect(await bodies('outsider')).toEqual(['Hello again', 'Mine', 'Rude', 'Quoting']);
    expect(await preview('outsider')).toBe('Quoting');
    expect((await say('test', 'About that', rude)).status).toBe(409);

    // A quote does not bring back what was deleted, and a report still has it.
    await say('outsider', 'Again', rude);
    expect((await lib.openConversation('test', conversation, 1)).messages).toMatchObject([
      { body: 'Again', quote: null },
    ]);
    const reported = await lib.conversationForReport('test', conversation);
    expect(reported.messages.map(({ body }) => body)).toContain('Rude');

    // With everything gone for one person, only their list loses the conversation.
    for (const { id: message } of (await lib.openConversation('test', conversation, 100)).messages) {
      await as('test', 'remove', { conversation, message });
    }
    expect(await preview('test')).toBeUndefined();
    expect(await bodies('outsider')).toEqual(['Hello again', 'Rude', 'Quoting', 'Again']);
  });

  it('can answer one message, but only from the same conversation', async () => {
    const say = async (user: string, body: string, replyTo?: unknown) =>
      as(user, 'send', { conversation: id, body, replyTo });
    await say('owner', 'Which day suits you?');
    const asked = (await lib.openConversation('test', id, 100)).messages.at(-1)!;
    expect((await say('test', 'Friday', asked.id)).status).toBe(200);

    // Shown to both, from each one's side, also when the question is on an earlier page.
    for (const [user, mine] of [
      ['owner', true],
      ['test', false],
    ] as const) {
      expect((await lib.openConversation(user, id, 1)).messages).toMatchObject([
        { body: 'Friday', quote: { id: asked.id, mine, body: 'Which day suits you?' } },
      ]);
    }

    // A message from someone else's conversation can never be quoted into this one.
    const other = String(
      (await as('outsider', 'send', { to: 'hidden-name', body: 'Private' })).body.conversation,
    );
    const secret = (await lib.openConversation('outsider', other, 1)).messages[0];
    expect((await say('owner', 'Look', secret.id)).status).toBe(409);
    expect((await say('owner', 'Look', 'x')).status).toBe(400);

    await as('owner', 'remove', { conversation: id, message: asked.id });
    expect((await lib.openConversation('test', id, 1)).messages).toMatchObject([
      { body: 'Friday', quote: null },
    ]);
    expect((await say('test', 'Hm?', asked.id)).status).toBe(409);
  });

  it('that their sender deleted are still in a report for a week, then erased', async () => {
    await as('owner', 'send', { conversation: id, body: 'A nasty one' });
    const nasty = (await lib.openConversation('test', id, 1)).messages[0].id;
    await as('owner', 'remove', { conversation: id, message: nasty });
    const seen = JSON.stringify([
      await lib.openConversation('test', id, 100),
      await lib.openConversation('owner', id, 100),
      await lib.listConversations('test'),
    ]);
    expect(seen).not.toContain('A nasty one');
    expect((await as('owner', 'remove', { conversation: id, message: nasty })).status).toBe(404);
    expect((await as('test', 'remove', { conversation: id, message: nasty })).status).toBe(404);

    await as('test', 'report', { conversation: id, details: 'See the deleted one' });
    expect(mails[0].text).toContain('/owner (deleted by them later): A nasty one');

    // Opening any conversation erases what was deleted more than a week ago, and nothing newer.
    const row = `http://localhost:${PORT}/rest/v1/messages?id=eq.${nasty}`;
    const kept = async () => ((await (await fetch(row)).json()) as unknown[]).length;
    await as('test', 'read', { conversation: id, upTo: nasty });
    expect(await kept()).toBe(1);
    const old = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString();
    await fetch(row, { method: 'PATCH', body: JSON.stringify({ deleted_at: old }) });
    await as('test', 'read', { conversation: id, upTo: nasty });
    expect(await kept()).toBe(0);
  });

  it('go to the site owner when someone in the conversation reports it', async () => {
    expect((await as('test', 'report', { conversation: id, details: 'Rude' })).status).toBe(200);
    expect(mails[0]).toMatchObject({ to: 'site@example.com', subject: 'Report about messages from /owner' });
    expect(mails[0].text).toContain('/owner: A secret hello');
  });

  it('have a daily limit for writing to new people', async () => {
    for (let i = 0; i < 10; i += 1) {
      await fetch(`http://localhost:${PORT}/rest/v1/conversations`, {
        method: 'POST',
        body: JSON.stringify({ user_a: `filler-${i}`, user_b: 'zz', started_by: 'hidden' }),
      });
    }
    expect((await as('hidden', 'send', { to: 'test-person', body: 'Hi' })).status).toBe(429);
  });
});
