import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { SESSION_COOKIE_OPTIONS } from '@/lib/supabase/cookies';

/** The public key for signing users in: the publishable key (sb_publishable_…) or the legacy anon key. */
export function publicKey(): string | undefined {
  return process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
}

/** The URL and public key that user sign-in uses, or null when accounts are not set up. */
export function authKeys(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL;
  const key = publicKey();
  return url && key ? { url, key } : null;
}

export class AuthNotConfiguredError extends Error {
  override name = 'AuthNotConfiguredError';
  constructor() {
    super('Accounts are not set up: set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.');
  }
}

/**
 * A Supabase client acting as the visitor, with their session in cookies. Create one per request.
 * In Server Components cookies are read-only, so refreshed tokens are written by the proxy instead.
 */
export async function createAuthClient(): Promise<SupabaseClient> {
  const keys = authKeys();
  if (!keys) throw new AuthNotConfiguredError();
  const store = await cookies();

  return createServerClient(keys.url, keys.key, {
    cookieOptions: SESSION_COOKIE_OPTIONS,
    cookies: {
      getAll: () => store.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) store.set(name, value, options);
        } catch {
          // Called from a Server Component, where cookies cannot be set. The proxy refreshes sessions.
        }
      },
    },
  });
}

/**
 * Whether the visitor seems to be signed in, judging only by their cookie. For choosing which
 * links to show, never for access: it skips checking (and refreshing) the session with Supabase.
 */
export async function hasSessionCookie(): Promise<boolean> {
  const store = await cookies();
  return store.getAll().some(({ name, value }) => /^sb-.+-auth-token(\.\d+)?$/.test(name) && value !== '');
}

/** The signed-in user, verified with Supabase (never trusted from the cookie alone), or null. */
export async function getCurrentUser(): Promise<User | null> {
  // Read cookies first, even when accounts are off: it marks every page that asks "who is this?"
  // as per-request, so it can never be frozen into a static page at build time.
  await cookies();
  if (!authKeys()) return null;
  const supabase = await createAuthClient();
  const { data, error } = await supabase.auth.getUser();
  return error ? null : data.user;
}

/**
 * Checks an email and password without signing anyone in here: 'wrong', 'unconfirmed' (right
 * password, email not confirmed yet) or 'confirmed'. Any session it happens to create is ended.
 */
export async function checkPassword(
  email: string,
  password: string,
): Promise<'wrong' | 'unconfirmed' | 'confirmed'> {
  const keys = authKeys();
  if (!keys) throw new AuthNotConfiguredError();
  const supabase = createClient(keys.url, keys.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error?.code === 'email_not_confirmed') return 'unconfirmed';
  if (error?.code === 'invalid_credentials') return 'wrong';
  if (error) throw error;
  if (data.session) await supabase.auth.signOut({ scope: 'local' });
  return 'confirmed';
}
