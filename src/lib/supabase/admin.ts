import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null | undefined;

/** The service-role client, or null when Supabase is not configured. Never import this from client code. */
export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  client =
    url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
  return client;
}

/**
 * Whether an account already uses this email, and if it is confirmed. Uses Supabase's admin user
 * search (a substring match), then compares exactly. Null when unknown (not configured, or failed).
 */
export async function findAccountByEmail(email: string): Promise<{ confirmed: boolean } | null | false> {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;

  const wanted = email.trim().toLowerCase();
  try {
    const response = await fetch(
      `${url}/auth/v1/admin/users?filter=${encodeURIComponent(wanted)}&per_page=100`,
      {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = (await response.json()) as {
      users?: { email?: string; email_confirmed_at?: string | null }[];
    };
    const match = body.users?.find((user) => user.email?.toLowerCase() === wanted);
    return match ? { confirmed: Boolean(match.email_confirmed_at) } : false;
  } catch (error) {
    console.error('Checking for an existing account failed:', error);
    return null;
  }
}
