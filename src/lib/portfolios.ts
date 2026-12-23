import 'server-only';
import { cache } from 'react';
import { toContent } from '@/lib/content/defaults';
import { DEFAULT_CATEGORY, parseContent, type Category, type PortfolioContent } from '@/lib/content/schema';
import { publishProblem } from '@/lib/content/view';
import { getSupabase } from '@/lib/supabase/admin';
import { isUsername } from '@/lib/username';

// Every function here uses the service-role client, which bypasses Row Level Security.
// Ownership is enforced by always filtering on the signed-in user's id, which callers
// take from a verified session, never from the request body.

const TABLE = 'portfolios';
const COLUMNS = 'user_id, username, data, published, updated_at';

export type Portfolio = {
  userId: string;
  username: string;
  content: PortfolioContent;
  published: boolean;
  updatedAt: string;
};

type Row = { user_id: string; username: string; data: unknown; published: boolean; updated_at: string };

export class StorageNotConfiguredError extends Error {
  override name = 'StorageNotConfiguredError';
  constructor() {
    super('Portfolios need Supabase: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
  }
}

/** Reading or writing failed; the message is safe to show. */
export class PortfolioStoreError extends Error {
  override name = 'PortfolioStoreError';
}

export class UsernameTakenError extends Error {
  override name = 'UsernameTakenError';
  constructor() {
    super('That username is taken. Please choose another');
  }
}

/** The portfolio is too empty to be public; the message says what to add. */
export class PortfolioNotReadyError extends Error {
  override name = 'PortfolioNotReadyError';
}

/** The portfolio changed since the editor loaded it (another tab or device saved first). */
export class PortfolioConflictError extends Error {
  override name = 'PortfolioConflictError';
  constructor() {
    super(
      'Your portfolio was changed in another tab or device. Reload the page to get the latest version (copy anything you need first).',
    );
  }
}

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new StorageNotConfiguredError();
  return supabase;
}

function fail(action: string, error: { code?: string; message: string }): never {
  if (error.code === 'PGRST205' || error.code === '42P01') {
    console.error('The portfolios table is missing: run supabase/schema.sql in the Supabase SQL editor.');
  } else {
    console.error(`Portfolio ${action} failed:`, error.message);
  }
  throw new PortfolioStoreError(`Could not ${action} the portfolio. Please try again.`);
}

function fromRow(row: Row): Portfolio {
  return {
    userId: row.user_id,
    username: row.username,
    content: toContent(row.data, `portfolio "${row.username}"`),
    published: row.published,
    updatedAt: row.updated_at,
  };
}

/** A published portfolio for the public page, or null (also when storage is not set up). */
export const getPublishedPortfolio = cache(async (username: string): Promise<Portfolio | null> => {
  const supabase = getSupabase();
  if (!supabase || !isUsername(username)) return null;

  const { data, error } = await supabase
    .from(TABLE)
    .select(COLUMNS)
    .eq('username', username)
    .eq('published', true)
    .maybeSingle<Row>();
  if (error) fail('load', error);
  return data ? fromRow(data) : null;
});

/** The signed-in user's own portfolio, published or not, or null before they have made one. */
export async function getOwnPortfolio(userId: string): Promise<Portfolio | null> {
  const { data, error } = await client().from(TABLE).select(COLUMNS).eq('user_id', userId).maybeSingle<Row>();
  if (error) fail('load', error);
  return data ? fromRow(data) : null;
}

export async function isUsernameTaken(username: string): Promise<boolean> {
  const { count, error } = await client()
    .from(TABLE)
    .select('user_id', { count: 'exact', head: true })
    .eq('username', username);
  if (error) fail('check', error);
  return (count ?? 0) > 0;
}

/** Creates the user's portfolio. One per account; the username must be free. */
export async function createPortfolio(
  userId: string,
  username: string,
  content: PortfolioContent,
): Promise<Portfolio> {
  const { data, error } = await client()
    .from(TABLE)
    .insert({ user_id: userId, username, data: content, published: false })
    .select(COLUMNS)
    .single<Row>();
  if (error?.code === '23505') {
    // Either the username is taken, or this account already has a portfolio.
    if (await getOwnPortfolio(userId)) throw new PortfolioStoreError('You already have a portfolio.');
    throw new UsernameTakenError();
  }
  if (error) fail('create', error);
  return fromRow(data!);
}

/**
 * Saves the owner's content and returns what was there before (to clean up replaced files).
 * `baseVersion` is the `updatedAt` the editor started from: if the portfolio has changed since,
 * nothing is saved, so one tab can never silently overwrite another's work.
 */
export async function savePortfolioContent(
  userId: string,
  content: PortfolioContent,
  baseVersion: string | null,
): Promise<{ previous: PortfolioContent; username: string; version: string }> {
  const current = await getOwnPortfolio(userId);
  if (!current) throw new PortfolioStoreError('Create your portfolio first.');
  if (baseVersion !== null && !sameInstant(baseVersion, current.updatedAt)) {
    throw new PortfolioConflictError();
  }

  if (current.published && publishProblem(content)) {
    throw new PortfolioNotReadyError(
      'A published portfolio needs your name and at least one section. Unpublish it first to clear it.',
    );
  }

  // Also conditional on the version just read, in case two saves arrive at the same moment.
  const { data, error } = await client()
    .from(TABLE)
    .update({ data: content })
    .eq('user_id', userId)
    .eq('updated_at', current.updatedAt)
    .select('updated_at')
    .maybeSingle<{ updated_at: string }>();
  if (error) fail('save', error);
  if (!data) throw new PortfolioConflictError();
  return { previous: current.content, username: current.username, version: data.updated_at };
}

/** True when two timestamps name the same moment, however they are written. */
export function sameInstant(a: string, b: string): boolean {
  if (a === b) return true;
  const [x, y] = [Date.parse(a), Date.parse(b)];
  // Postgres keeps microseconds and Date only milliseconds, so compare the digits too.
  const micros = (value: string) => /\.(\d+)/.exec(value)?.[1]?.padEnd(6, '0') ?? '000000';
  return !Number.isNaN(x) && x === y && micros(a) === micros(b);
}

/** Shows or hides the portfolio. An empty one cannot be shown. Returns its username and new version. */
export async function setPublished(
  userId: string,
  published: boolean,
): Promise<{ username: string; version: string }> {
  if (published) {
    const current = await getOwnPortfolio(userId);
    const problem = current && publishProblem(current.content);
    if (problem) throw new PortfolioNotReadyError(problem);
  }
  const { data, error } = await client()
    .from(TABLE)
    .update({ published })
    .eq('user_id', userId)
    .select('username, updated_at')
    .maybeSingle<{ username: string; updated_at: string }>();
  if (error) fail('update', error);
  if (!data) throw new PortfolioStoreError('Create your portfolio first.');
  return { username: data.username, version: data.updated_at };
}

/** Moves the portfolio to a new address. The old /username stops working at once. */
export async function changeUsername(
  userId: string,
  username: string,
): Promise<{ previous: string; username: string; version: string }> {
  const current = await getOwnPortfolio(userId);
  if (!current) throw new PortfolioStoreError('Create your portfolio first.');
  if (current.username === username) {
    return { previous: username, username, version: current.updatedAt };
  }

  const { data, error } = await client()
    .from(TABLE)
    .update({ username })
    .eq('user_id', userId)
    .select('updated_at')
    .maybeSingle<{ updated_at: string }>();
  if (error?.code === '23505') throw new UsernameTakenError();
  if (error) fail('update', error);
  if (!data) throw new PortfolioStoreError('Create your portfolio first.');
  return { previous: current.username, username, version: data.updated_at };
}

/** What a list of portfolios shows about each one. Never contact details. */
export type PortfolioCard = {
  username: string;
  name: string;
  title: string;
  photo: string;
  category: Category;
};

type CardRow = { username: string; hero: unknown; settings: unknown; category: unknown };

/** The public card for a stored portfolio, leaving out what its owner has hidden. */
export function toCard({ username, hero, settings, category }: CardRow): PortfolioCard {
  const parsed = parseContent({ hero, settings, category: category ?? undefined });
  if (!parsed.success) return { username, name: '', title: '', photo: '', category: 'other' };
  const { hero: shown, settings: options, category: kind } = parsed.data;
  return {
    username,
    name: options.hero.showName ? shown.name : '',
    title: options.hero.showTitle ? shown.title : '',
    photo: options.hero.showLogo ? shown.logo : '',
    category: kind,
  };
}

/** Published portfolios for the public lists, newest first, or null when they cannot be loaded. */
export async function listPublishedPortfolios({
  category,
  limit,
  offset = 0,
}: {
  category?: Category;
  limit: number;
  offset?: number;
}): Promise<{ portfolios: PortfolioCard[]; hasMore: boolean } | null> {
  const supabase = getSupabase();
  if (!supabase) return { portfolios: [], hasMore: false };
  // Only the parts a card needs, and one extra row to know whether there are more.
  let query = supabase
    .from(TABLE)
    .select('username, hero:data->hero, settings:data->settings, category:data->category')
    .eq('published', true);
  if (category === DEFAULT_CATEGORY) {
    // Portfolios saved before categories existed count as the default one.
    query = query.or(`data->>category.eq.${category},data->>category.is.null`);
  } else if (category) {
    query = query.eq('data->>category', category);
  }

  const { data, error } = await query
    .order('created_at', { ascending: false })
    .order('username')
    .range(offset, offset + limit)
    .returns<CardRow[]>();
  if (error) {
    console.error('Listing portfolios failed:', error.message);
    return null;
  }
  return { portfolios: data.slice(0, limit).map(toCard), hasMore: data.length > limit };
}

/** Published usernames for the sitemap, newest first. */
export async function listPublishedUsernames(
  limit = 5000,
): Promise<{ username: string; updatedAt: string }[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from(TABLE)
    .select('username, updated_at')
    .eq('published', true)
    .order('updated_at', { ascending: false })
    .limit(limit);
  if (error) {
    console.error('Listing portfolios failed:', error.message);
    return [];
  }
  return data.map((row) => ({ username: row.username as string, updatedAt: row.updated_at as string }));
}

/**
 * Where a portfolio's contact-form messages go: its owner's sign-in email, which Supabase has
 * verified. Never the address typed into the content, or anyone could relay mail to a stranger.
 */
export async function getOwnerEmail(userId: string): Promise<string | null> {
  const { data, error } = await client().auth.admin.getUserById(userId);
  if (error) {
    console.error('Looking up a portfolio owner failed:', error.message);
    return null;
  }
  return data.user.email_confirmed_at ? (data.user.email ?? null) : null;
}
