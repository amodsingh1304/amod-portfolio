import 'server-only';
import { MESSAGE_LIMITS } from '@/lib/constants';
import { getPublishedPortfolio, toCard } from '@/lib/portfolios';
import { getSupabase } from '@/lib/supabase/admin';
import { normalizeUsername } from '@/lib/username';

// Private messages between two accounts. These functions use the service-role client, which bypasses
// Row Level Security, so each one takes the signed-in user's id (from a verified session, never from
// the request) and only ever touches conversations that user is one of the two people in.

const CONVERSATION =
  'id, user_a, user_b, last_message_id, last_sender, last_body, last_message_at, a_read_id, b_read_id';
const HOUR_MS = 60 * 60 * 1000;

type Row = {
  id: string;
  user_a: string;
  user_b: string;
  last_message_id: number;
  last_sender: string | null;
  last_body: string;
  last_message_at: string;
  a_read_id: number;
  b_read_id: number;
};

/** The other person, as shown in the inbox. Their account id and email never leave the server. */
export type Person = { username: string; name: string; photo: string; published: boolean };
export type ConversationSummary = {
  id: string;
  person: Person;
  preview: string;
  mine: boolean;
  at: string;
  unread: boolean;
};
export type Quote = { id: number; mine: boolean; body: string };
/** `quote` is the message this one answers, if it still exists. */
export type Message = { id: number; mine: boolean; body: string; at: string; quote: Quote | null };

/** Something the person can be told; the message is safe to show. */
export class MessageError extends Error {
  override name = 'MessageError';
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

/** The tables are missing: supabase/schema.sql has not been run since the inbox was added. */
export class InboxNotReadyError extends MessageError {
  override name = 'InboxNotReadyError';
  constructor() {
    super('The inbox is not available yet.', 503);
  }
}

const quoteGone = () => new MessageError('The message you are replying to was deleted', 409);
const notFound = () => new MessageError('Conversation not found', 404);

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new InboxNotReadyError();
  return supabase;
}

function fail(action: string, error: { code?: string; message: string }): never {
  // A missing table, or a column added to one since.
  if (['PGRST205', '42P01', 'PGRST204', '42703'].includes(error.code ?? '')) {
    console.error(
      'The message tables are missing or out of date: run `npm run db:setup`, or supabase/schema.sql.',
    );
    throw new InboxNotReadyError();
  }
  console.error(`Messages: could not ${action}:`, error.message);
  throw new MessageError('Something went wrong with your messages. Please try again.', 500);
}

const mineOnly = (userId: string) => `user_a.eq.${userId},user_b.eq.${userId}`;
const sideOf = (row: Row, userId: string) => (row.user_a === userId ? 'a' : 'b');
const otherOf = (row: Row, userId: string) => (row.user_a === userId ? row.user_b : row.user_a);
const isUnread = (row: Row, userId: string) =>
  row.last_sender !== userId && row.last_message_id > row[`${sideOf(row, userId)}_read_id`];

/** The conversation, if this user is one of the two people in it. Anyone else gets "not found". */
async function ownConversation(userId: string, id: string): Promise<Row> {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) throw notFound();
  const { data, error } = await client()
    .from('conversations')
    .select(CONVERSATION)
    .eq('id', id)
    .or(mineOnly(userId))
    .maybeSingle<Row>();
  if (error) fail('open a conversation', error);
  if (!data || (data.user_a !== userId && data.user_b !== userId)) throw notFound();
  return data;
}

async function peopleOf(userIds: string[]): Promise<Map<string, Person>> {
  if (userIds.length === 0) return new Map();
  const { data, error } = await client()
    .from('portfolios')
    .select(
      'user_id, username, published, hero:data->hero, settings:data->settings, category:data->category, theme:data->theme',
    )
    .in('user_id', userIds)
    .returns<(Parameters<typeof toCard>[0] & { user_id: string; published: boolean })[]>();
  if (error) fail('load people', error);
  return new Map(
    data.map((row) => {
      const { username, name, photo } = toCard(row);
      return [row.user_id, { username, name: name || username, photo, published: row.published }];
    }),
  );
}
const NOBODY: Person = { username: '', name: 'Someone', photo: '', published: false };

async function latestRows(userId: string): Promise<Row[]> {
  const { data, error } = await client()
    .from('conversations')
    .select(CONVERSATION)
    .or(mineOnly(userId))
    .gt('last_message_id', 0)
    .order('last_message_id', { ascending: false })
    .limit(MESSAGE_LIMITS.conversations)
    .returns<Row[]>();
  if (error) fail('list conversations', error);
  return data;
}

const MESSAGE = 'id, sender_id, body, created_at, reply_to, deleted_at';
type MessageRow = {
  id: number;
  sender_id: string;
  body: string;
  created_at: string;
  reply_to: number | null;
  deleted_at: string | null;
};

const shorten = (text: string) => [...text.replace(/\s+/g, ' ')].slice(0, 120).join('');

/** What a conversation remembers about its latest message, for the list. */
const latestOf = (message: { id: number; sender_id: string; body: string; created_at: string }) => ({
  last_message_id: message.id,
  last_sender: message.sender_id,
  last_body: shorten(message.body),
  last_message_at: message.created_at,
});

/** Leaves out what the user deleted from their own inbox. Goes with `deleted_at is null`. */
const visibleTo = (userId: string) => `sender_id.eq.${userId},hidden.eq.false`;

/** The latest message in a conversation: of all, or of those a user still sees. */
async function latestMessage(conversationId: string, userId?: string): Promise<MessageRow | undefined> {
  let query = client()
    .from('messages')
    .select(MESSAGE)
    .eq('conversation_id', conversationId)
    .is('deleted_at', null);
  if (userId) query = query.or(visibleTo(userId));
  const { data, error } = await query.order('id', { ascending: false }).limit(1).returns<MessageRow[]>();
  if (error) fail('load messages', error);
  return data[0];
}

/** Shows the message before it where the user deleted the latest one from their own inbox. */
async function withoutHidden(rows: Row[], userId: string): Promise<Row[]> {
  const received = rows.filter((row) => row.last_sender !== userId).map((row) => row.last_message_id);
  if (received.length === 0) return rows;
  const { data, error } = await client()
    .from('messages')
    .select('id')
    .in('id', received)
    .eq('hidden', true)
    .returns<{ id: number }[]>();
  if (error) fail('list conversations', error);
  if (data.length === 0) return rows;

  const hidden = new Set(data.map((row) => row.id));
  const shown = await Promise.all(
    rows.map(async (row) => {
      if (!hidden.has(row.last_message_id)) return [row];
      const latest = await latestMessage(row.id, userId);
      return latest ? [{ ...row, ...latestOf(latest) }] : [];
    }),
  );
  return shown.flat().sort((a, b) => b.last_message_id - a.last_message_id);
}

/** The user's conversations, newest first. */
export async function listConversations(userId: string): Promise<ConversationSummary[]> {
  const rows = await withoutHidden(await latestRows(userId), userId);
  const people = await peopleOf(rows.map((row) => otherOf(row, userId)));
  return rows.map((row) => ({
    id: row.id,
    person: people.get(otherOf(row, userId)) ?? NOBODY,
    preview: row.last_body,
    mine: row.last_sender === userId,
    at: row.last_message_at,
    unread: isUnread(row, userId),
  }));
}

/** How many conversations have something new for the user. */
export async function countUnread(userId: string): Promise<number> {
  return (await latestRows(userId)).filter((row) => isUnread(row, userId)).length;
}

type Block = { blocker_id: string; blocked_id: string };

async function blocksBetween(a: string, b: string): Promise<Block[]> {
  const { data, error } = await client()
    .from('message_blocks')
    .select('blocker_id, blocked_id')
    .in('blocker_id', [a, b])
    .in('blocked_id', [a, b])
    .returns<Block[]>();
  if (error) fail('check blocks', error);
  return data;
}

async function messagesIn(
  conversationId: string,
  userId: string,
  limit: number,
  { withHidden = false } = {},
): Promise<(Message & { deleted: boolean })[]> {
  const select = () => {
    const query = client().from('messages').select(MESSAGE).eq('conversation_id', conversationId);
    return withHidden ? query : query.is('deleted_at', null).or(visibleTo(userId));
  };
  const { data, error } = await select()
    .order('id', { ascending: false })
    .limit(limit)
    .returns<MessageRow[]>();
  if (error) fail('load messages', error);

  // An answer may quote a message from before the ones on this page.
  const known = new Map(data.map((row) => [row.id, row]));
  const earlier = data.flatMap(({ reply_to }) => (reply_to && !known.has(reply_to) ? [reply_to] : []));
  if (earlier.length > 0) {
    const quoted = await select()
      .in('id', [...new Set(earlier)])
      .returns<MessageRow[]>();
    if (quoted.error) fail('load quoted messages', quoted.error);
    for (const row of quoted.data) known.set(row.id, row);
  }

  return data.reverse().map((row) => {
    const quoted = row.reply_to ? known.get(row.reply_to) : undefined;
    return {
      id: row.id,
      mine: row.sender_id === userId,
      body: row.body,
      at: row.created_at,
      deleted: row.deleted_at !== null,
      quote: quoted ? { id: quoted.id, mine: quoted.sender_id === userId, body: shorten(quoted.body) } : null,
    };
  });
}

/** One conversation with its latest messages, oldest first. */
export async function openConversation(userId: string, id: string, limit: number) {
  const row = await ownConversation(userId, id);
  const other = otherOf(row, userId);
  const [people, blocks, messages] = await Promise.all([
    peopleOf([other]),
    blocksBetween(userId, other),
    messagesIn(row.id, userId, limit + 1),
  ]);
  return {
    id: row.id,
    person: people.get(other) ?? NOBODY,
    /** Only whether this user blocked the other; being blocked is not revealed here. */
    blocked: blocks.some((block) => block.blocker_id === userId),
    messages: messages.slice(-limit).map(({ deleted: _, ...message }): Message => message),
    hasOlder: messages.length > limit,
  };
}

/** Whether new people may write to this user. Everyone may until they switch it off. */
export async function acceptsMessages(userId: string): Promise<boolean> {
  const { data, error } = await client()
    .from('message_settings')
    .select('accepts')
    .eq('user_id', userId)
    .maybeSingle<{ accepts: boolean }>();
  if (error) fail('read settings', error);
  return data?.accepts ?? true;
}

export async function setAcceptsMessages(userId: string, accepts: boolean): Promise<void> {
  const { error } = await client().from('message_settings').upsert({ user_id: userId, accepts });
  if (error) fail('save settings', error);
}

const pairOf = (x: string, y: string) => (x < y ? { user_a: x, user_b: y } : { user_a: y, user_b: x });

async function findBetween(userId: string, otherId: string): Promise<Row | null> {
  const { user_a, user_b } = pairOf(userId, otherId);
  const { data, error } = await client()
    .from('conversations')
    .select(CONVERSATION)
    .eq('user_a', user_a)
    .eq('user_b', user_b)
    .maybeSingle<Row>();
  if (error) fail('find a conversation', error);
  return data;
}

/** The owner of a published portfolio, to write to, and any conversation there already is. */
async function recipientFor(userId: string, username: string) {
  const portfolio = await getPublishedPortfolio(normalizeUsername(username));
  if (!portfolio) throw new MessageError('There is no published profile with that username', 404);
  if (portfolio.userId === userId) throw new MessageError('This is your own profile', 400);
  return { userId: portfolio.userId, existing: await findBetween(userId, portfolio.userId) };
}

/**
 * Which of these published profiles get a Message button for the signed-in user: not their own, and
 * not people they blocked or who switched messages off. Being blocked by someone is not given away. None when the user has no portfolio, or when it cannot be
 * found out: the profiles themselves must still show.
 */
export async function messageable(userId: string, usernames: string[]): Promise<Set<string>> {
  const supabase = getSupabase();
  if (!supabase || usernames.length === 0) return new Set();
  try {
    const { data: people, error } = await supabase
      .from('portfolios')
      .select('user_id, username')
      .in('username', usernames)
      .returns<{ user_id: string; username: string }[]>();
    if (error) fail('load people', error);
    const [closed, blocked, me] = await Promise.all([
      supabase
        .from('message_settings')
        .select('user_id')
        .eq('accepts', false)
        .in(
          'user_id',
          people.map((person) => person.user_id),
        )
        .returns<{ user_id: string }[]>(),
      supabase
        .from('message_blocks')
        .select('blocked_id')
        .eq('blocker_id', userId)
        .returns<{ blocked_id: string }[]>(),
      peopleOf([userId]),
    ]);
    if (closed.error) fail('read settings', closed.error);
    if (blocked.error) fail('check blocks', blocked.error);
    if (!me.has(userId)) return new Set();
    const off = new Set([
      userId,
      ...closed.data.map((row) => row.user_id),
      ...blocked.data.map((row) => row.blocked_id),
    ]);
    return new Set(people.filter((person) => !off.has(person.user_id)).map((person) => person.username));
  } catch {
    return new Set();
  }
}

async function startConversation(userId: string, otherId: string): Promise<Row> {
  if (!(await acceptsMessages(otherId))) {
    throw new MessageError('This person is not accepting new messages', 403);
  }
  // Counted in the database, so the limit holds on every server.
  const since = new Date(Date.now() - 24 * HOUR_MS).toISOString();
  const { data: recent, error: countError } = await client()
    .from('conversations')
    .select('id')
    .eq('started_by', userId)
    .gt('created_at', since)
    .limit(MESSAGE_LIMITS.newPerDay);
  if (countError) fail('count new conversations', countError);
  if (recent.length >= MESSAGE_LIMITS.newPerDay) {
    throw new MessageError('You have written to many new people today. Please try again tomorrow.', 429);
  }

  const { data, error } = await client()
    .from('conversations')
    .insert({ ...pairOf(userId, otherId), started_by: userId })
    .select(CONVERSATION)
    .single<Row>();
  if (error?.code === '23505') {
    // The other person started it at the same moment.
    const existing = await findBetween(userId, otherId);
    if (existing) return existing;
  }
  if (error) fail('start a conversation', error);
  return data!;
}

/** Sends to a conversation the user is in, or to the owner of a published portfolio. Returns its id. */
export async function sendMessage(
  userId: string,
  target: { conversation: string } | { username: string },
  body: string,
  /** The message in this conversation that this one answers. */
  replyTo: number | null = null,
): Promise<string> {
  // Only people with a portfolio can write, so the reader can always see who it is from.
  if (!(await peopleOf([userId])).has(userId)) {
    throw new MessageError('Create your portfolio first, so people can see who you are', 400);
  }

  let row: Row | null;
  let recipientId: string;
  if ('conversation' in target) {
    row = await ownConversation(userId, target.conversation);
    recipientId = otherOf(row, userId);
  } else {
    const recipient = await recipientFor(userId, target.username);
    row = recipient.existing;
    recipientId = recipient.userId;
  }

  const blocks = await blocksBetween(userId, recipientId);
  if (blocks.some((block) => block.blocker_id === userId)) {
    throw new MessageError('You have blocked this person. Unblock them to write.', 403);
  }
  if (blocks.length > 0) throw new MessageError('This person is not accepting new messages', 403);
  row ??= await startConversation(userId, recipientId);

  if (replyTo !== null) {
    // Only from this same conversation, or a reply could show someone else's message.
    const { data: quoted, error: quoteError } = await client()
      .from('messages')
      .select('id')
      .eq('id', replyTo)
      .eq('conversation_id', row.id)
      .is('deleted_at', null)
      .or(visibleTo(userId));
    if (quoteError) fail('find a quoted message', quoteError);
    if (quoted.length === 0) throw quoteGone();
  }

  const { data, error } = await client()
    .from('messages')
    .insert({ conversation_id: row.id, sender_id: userId, body, reply_to: replyTo })
    .select('id, created_at')
    .single<{ id: number; created_at: string }>();
  if (error?.code === '23503' && replyTo !== null) throw quoteGone();
  if (error) fail('send a message', error);

  // The older of two messages sent together must not replace the newer one here.
  const { error: updateError } = await client()
    .from('conversations')
    .update(latestOf({ ...data, sender_id: userId, body }))
    .eq('id', row.id)
    .lt('last_message_id', data.id);
  if (updateError) fail('update a conversation', updateError);
  return row.id;
}

/**
 * Deletes a message: one the user sent goes for both people, one they received only from their own
 * inbox, so nobody can take away what the other person wrote. A sent one is kept out of sight for a
 * week, so deleting it does not hide it from a report.
 */
export async function deleteMessage(userId: string, id: string, messageId: number): Promise<void> {
  const row = await ownConversation(userId, id);
  const { data: sent, error } = await client()
    .from('messages')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', messageId)
    .eq('conversation_id', row.id)
    .eq('sender_id', userId)
    .is('deleted_at', null)
    .select('id');
  if (error) fail('delete a message', error);

  if (sent.length === 0) {
    const { data: received, error: hideError } = await client()
      .from('messages')
      .update({ hidden: true })
      .eq('id', messageId)
      .eq('conversation_id', row.id)
      .neq('sender_id', userId)
      .is('deleted_at', null)
      .select('id');
    if (hideError) fail('hide a message', hideError);
    if (received.length === 0) throw new MessageError('Message not found', 404);
    // Something deleted is not news.
    return markRead(userId, id, messageId);
  }

  // The list shows the latest message, so it must not keep the text of a deleted one.
  const latest = await latestMessage(row.id);
  const { error: updateError } = await client()
    .from('conversations')
    .update(latest ? latestOf(latest) : { last_message_id: 0, last_sender: null, last_body: '' })
    .eq('id', row.id)
    // Unless something newer was sent meanwhile.
    .eq('last_message_id', messageId);
  if (updateError) fail('update a conversation', updateError);
}

/** Removes for good what was deleted long enough ago. A problem here must not stop the caller. */
async function eraseDeleted(): Promise<void> {
  const before = new Date(Date.now() - MESSAGE_LIMITS.deletedDays * 24 * HOUR_MS).toISOString();
  const { error } = await client().from('messages').delete().lt('deleted_at', before);
  if (error) console.error('Messages: could not erase deleted messages:', error.message);
}

/** Remembers how far the user has read. It never moves back. */
export async function markRead(userId: string, id: string, upTo: number): Promise<void> {
  const row = await ownConversation(userId, id);
  const column = `${sideOf(row, userId)}_read_id`;
  const { error } = await client()
    .from('conversations')
    .update({ [column]: Math.min(upTo, row.last_message_id) })
    .eq('id', row.id)
    .lt(column, Math.min(upTo, row.last_message_id));
  if (error) fail('mark as read', error);
  // Runs whenever anyone opens a conversation, which is often enough to keep to the week.
  await eraseDeleted();
}

/** Blocks or unblocks the other person in a conversation. */
export async function setBlocked(userId: string, id: string, blocked: boolean): Promise<void> {
  const pair = { blocker_id: userId, blocked_id: otherOf(await ownConversation(userId, id), userId) };
  const table = client().from('message_blocks');
  const { error } = blocked ? await table.upsert(pair) : await table.delete().match(pair);
  if (error) fail('change a block', error);
}

/** What someone reporting a conversation sends to the people who run the site. */
export async function conversationForReport(userId: string, id: string) {
  const row = await ownConversation(userId, id);
  const other = otherOf(row, userId);
  const [people, messages] = await Promise.all([
    peopleOf([userId, other]),
    // Also what either of them deleted: it may be the reason for the report.
    messagesIn(row.id, userId, MESSAGE_LIMITS.reported, { withHidden: true }),
  ]);
  return {
    reporter: (people.get(userId) ?? NOBODY).username,
    reported: (people.get(other) ?? NOBODY).username,
    reportedId: other,
    messages,
  };
}
