// What the database scripts share: the settings from .env, and a connection.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
export const SCHEMA_FILE = `${ROOT}supabase/schema.sql`;

/** The tables that a schema file creates, each after the ones it refers to. */
export const tablesIn = (schema) =>
  [...schema.matchAll(/^create table if not exists public\.(\w+)/gm)].map(([, name]) => name);

export function loadSettings() {
  // Next.js's own order: the first file that has a value wins, and real variables win over files.
  for (const file of ['.env.local', '.env']) {
    if (existsSync(ROOT + file)) process.loadEnvFile(ROOT + file);
  }
}

/** Why DATABASE_URL cannot be used yet, or null when it can be tried. */
export function urlProblem(url) {
  if (!url) return 'DATABASE_URL is missing in .env. See .env.example.';
  // Not tried: the database locks out a computer that keeps sending a wrong password.
  if (/YOUR-(DATABASE-)?PASSWORD/.test(url)) return 'put your database password in DATABASE_URL in .env.';
  return null;
}

/** Connects, hands over a function that sends SQL and resolves to the rows, and always disconnects. */
export async function withDatabase(url, work) {
  const { default: pg } = await import('pg');
  const local = ['localhost', '127.0.0.1'].includes(new URL(url).hostname);
  const client = new pg.Client({
    connectionString: url,
    // Encrypted. Supabase signs its certificate itself, so it cannot be checked against public ones.
    ssl: local ? false : { rejectUnauthorized: false },
    connectionTimeoutMillis: 10_000,
    query_timeout: 30_000,
  });
  client.on('error', () => undefined);
  try {
    await client.connect();
    return await work(async (sql) => (await client.query(sql)).rows);
  } finally {
    await client.end().catch(() => undefined);
  }
}

/** Only the reason: the address holds the password. */
export function reasonOf(error, url) {
  if (error?.code === 'ERR_INVALID_URL') return 'DATABASE_URL is not a valid address';
  return String(error?.message || error?.code || 'unknown reason').replaceAll(url, 'DATABASE_URL');
}
