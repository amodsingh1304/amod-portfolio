import 'server-only';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { getSupabase } from '@/lib/supabase';

// The admin password once it has been changed, the pending emailed codes, and the
// recovery email the admin bound in the dashboard.
// Until a password is saved here, ADMIN_PASSWORD from the environment is used.
//
// In Supabase this is row 2 of portfolio_content (row 1 is the site content), so it
// needs no table of its own and no SQL to set up. Row Level Security on that table
// keeps it server-only. Locked out? Delete row 2 to go back to ADMIN_PASSWORD.

const TABLE = 'portfolio_content';
const ROW_ID = 2;
/** PostgREST and Postgres codes for "this table does not exist". */
const MISSING_TABLE = new Set(['PGRST205', '42P01']);
const SETUP_HINT =
  'Run supabase/schema.sql in the Supabase SQL editor to create the portfolio_content table.';
/** Saves that lose a race are retried this many times. */
const MAX_TRIES = 5;

/** Local stand-in for Supabase during development. Git-ignored. */
const localFile = () => join(process.cwd(), '.data', 'admin-auth.json');
const canUseLocalFile = () => process.env.NODE_ENV !== 'production';

export type AdminCredentials = {
  passwordHash: string | null;
  /** Epoch milliseconds. Sessions issued before this are no longer valid. */
  passwordChangedAt: number | null;
  /** The emailed password reset code, as a keyed hash. */
  resetCodeHash: string | null;
  resetCodeExpiresAt: number | null;
  resetCodeAttempts: number;
  /** Where password reset codes go, once the admin has bound and confirmed one. */
  recoveryEmail: string | null;
  /** An address waiting to be confirmed with the code emailed to it. */
  pendingEmail: string | null;
  pendingEmailCodeHash: string | null;
  pendingEmailExpiresAt: number | null;
  pendingEmailAttempts: number;
};

type Stored = AdminCredentials & { version: number };

const EMPTY: Stored = {
  passwordHash: null,
  passwordChangedAt: null,
  resetCodeHash: null,
  resetCodeExpiresAt: null,
  resetCodeAttempts: 0,
  recoveryEmail: null,
  pendingEmail: null,
  pendingEmailCodeHash: null,
  pendingEmailExpiresAt: null,
  pendingEmailAttempts: 0,
  version: 0,
};

/** Reading failed: callers must refuse access rather than fall back to the environment password. */
export class CredentialsUnavailableError extends Error {
  override name = 'CredentialsUnavailableError';
}

/** There is nowhere to save credentials yet; the message says what to set up. */
export class CredentialStoreNotReadyError extends Error {
  override name = 'CredentialStoreNotReadyError';
}

const text = (value: unknown) => (typeof value === 'string' && value ? value : null);
const time = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const count = (value: unknown) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : 0;

/** Keeps only well-formed fields, so a hand-edited row cannot inject odd values. */
function parse(value: unknown): Stored {
  if (!value || typeof value !== 'object') return EMPTY;
  const raw = value as Record<string, unknown>;
  return {
    passwordHash: text(raw.passwordHash),
    passwordChangedAt: time(raw.passwordChangedAt),
    resetCodeHash: text(raw.resetCodeHash),
    resetCodeExpiresAt: time(raw.resetCodeExpiresAt),
    resetCodeAttempts: count(raw.resetCodeAttempts),
    recoveryEmail: text(raw.recoveryEmail),
    pendingEmail: text(raw.pendingEmail),
    pendingEmailCodeHash: text(raw.pendingEmailCodeHash),
    pendingEmailExpiresAt: time(raw.pendingEmailExpiresAt),
    pendingEmailAttempts: count(raw.pendingEmailAttempts),
    version: count(raw.version),
  };
}

function storeError(error: { code?: string; message: string }, action: string): Error {
  if (error.code && MISSING_TABLE.has(error.code)) return new CredentialStoreNotReadyError(SETUP_HINT);
  console.error(`Admin credentials ${action} failed:`, error.message);
  return new Error(`Could not ${action} admin credentials`);
}

/** The stored row, or null when there is none yet. */
async function readStored(): Promise<Stored | null> {
  const supabase = getSupabase();

  if (supabase) {
    const { data, error } = await supabase.from(TABLE).select('data').eq('id', ROW_ID).maybeSingle();
    if (!error) return data ? parse(data.data) : null;
    if (error.code && MISSING_TABLE.has(error.code)) return null;
    console.error('Reading admin credentials failed:', error.message);
    throw new CredentialsUnavailableError('Could not read admin credentials');
  }

  if (canUseLocalFile()) {
    try {
      return parse(JSON.parse(await readFile(localFile(), 'utf-8')));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
  return null;
}

export async function readCredentials(): Promise<AdminCredentials> {
  return (await readStored()) ?? EMPTY;
}

/**
 * Applies `change` to the current credentials and saves the result atomically: if someone else
 * saved in between, it re-reads and runs `change` again, so no save is ever lost or mixed.
 * `change` returns null to save nothing. Returns the credentials as saved (or as read).
 */
export async function updateCredentials(
  change: (current: AdminCredentials) => Partial<AdminCredentials> | null,
): Promise<AdminCredentials> {
  const supabase = getSupabase();
  if (!supabase && !canUseLocalFile()) {
    throw new CredentialStoreNotReadyError(
      'Password changes need Supabase: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.',
    );
  }

  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const stored = await readStored();
    const current = stored ?? EMPTY;
    const patch = change(current);
    if (!patch) return current;
    const next: Stored = { ...current, ...patch, version: current.version + 1 };

    if (!supabase) {
      await mkdir(dirname(localFile()), { recursive: true });
      await writeFile(localFile(), JSON.stringify(next, null, 2), 'utf-8');
      return next;
    }

    if (!stored) {
      const { error } = await supabase.from(TABLE).insert({ id: ROW_ID, data: next });
      if (!error) return next;
      if (error.code === '23505') continue; // Someone else created the row first.
      throw storeError(error, 'save');
    }

    // Compare-and-set on the version, so a save based on stale data matches no row.
    let query = supabase.from(TABLE).update({ data: next }).eq('id', ROW_ID);
    query = current.version
      ? query.eq('data->>version', String(current.version))
      : query.is('data->version', null);
    const { data, error } = await query.select('id');
    if (error) throw storeError(error, 'save');
    if (data.length > 0) return next;
  }

  throw new CredentialsUnavailableError('Admin credentials kept changing; try again');
}
