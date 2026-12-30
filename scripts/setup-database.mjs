// Creates whatever supabase/schema.sql describes and the database does not have yet. Runs by itself
// before `npm run dev`, `npm run build` and `npm start` when DATABASE_URL is set, or by hand:
//   npm run db:setup
// It never deletes anything, and a problem here never stops the site from starting.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** The tables that a schema file creates. */
export const tablesIn = (schema) =>
  [...schema.matchAll(/^create table if not exists public\.(\w+)/gm)].map(([, name]) => name);

/**
 * Brings the database up to date and returns the tables that were missing, or null when there was
 * nothing to do. The schema's fingerprint is kept as a comment on a table, so a normal start asks
 * one question and changes nothing. `run` sends SQL and resolves to the rows.
 */
export async function setUpDatabase(run, schema) {
  const tables = tablesIn(schema);
  const version = `schema ${createHash('sha256').update(schema.replace(/\r\n/g, '\n')).digest('hex').slice(0, 16)}`;
  const look = async () => {
    const names = tables.map((name) => `('${name}')`).join(', ');
    const rows = await run(
      `select name, to_regclass('public.' || name) is not null as present,
              obj_description(to_regclass('public.' || name), 'pg_class') as note
         from (values ${names}) as wanted (name)`,
    );
    return {
      missing: rows.filter((row) => !row.present).map((row) => row.name),
      current: rows.find((row) => row.name === 'portfolios')?.note === version,
    };
  };

  const before = await look();
  if (before.missing.length === 0 && before.current) return null;

  // All or nothing, one server at a time, and without waiting long for a busy table.
  await run('begin');
  try {
    await run("set local lock_timeout = '5s'");
    await run('select pg_advisory_xact_lock(727274)');
    await run(schema);
    await run(`comment on table public.portfolios is '${version}'`);
    await run('commit');
  } catch (error) {
    await run('rollback');
    throw error;
  }
  return before.missing;
}

async function main() {
  // Next.js's own order: the first file that has a value wins, and real variables win over files.
  for (const file of ['.env.local', '.env']) {
    if (existsSync(ROOT + file)) process.loadEnvFile(ROOT + file);
  }
  const url = process.env.DATABASE_URL;
  if (!url) {
    if (process.argv.includes('--required')) {
      console.error('Database setup needs DATABASE_URL in .env. See .env.example.');
      process.exitCode = 1;
    }
    return;
  }

  // Not tried: the database locks out a computer that keeps sending a wrong password.
  if (/YOUR-(DATABASE-)?PASSWORD/.test(url)) {
    console.error('Database setup skipped: put your database password in DATABASE_URL in .env.');
    if (process.argv.includes('--required')) process.exitCode = 1;
    return;
  }

  let client;
  try {
    const { default: pg } = await import('pg');
    const local = ['localhost', '127.0.0.1'].includes(new URL(url).hostname);
    client = new pg.Client({
      connectionString: url,
      // Encrypted. Supabase signs its certificate itself, so it cannot be checked against public ones.
      ssl: local ? false : { rejectUnauthorized: false },
      connectionTimeoutMillis: 10_000,
      query_timeout: 30_000,
    });
    client.on('error', () => undefined);
    await client.connect();
    const run = async (sql) => (await client.query(sql)).rows;
    const created = await setUpDatabase(run, readFileSync(`${ROOT}supabase/schema.sql`, 'utf8'));
    if (created === null) console.warn('Database: everything is there.');
    else if (created.length > 0) console.warn(`Database: created ${created.join(', ')}.`);
    else console.warn('Database: brought up to date.');
  } catch (error) {
    // Only the reason: the address holds the password.
    const reason =
      error?.code === 'ERR_INVALID_URL'
        ? 'DATABASE_URL is not a valid address'
        : error?.message || error?.code || 'unknown reason';
    console.error(
      `Database setup failed, starting anyway: ${String(reason).replaceAll(url, 'DATABASE_URL')}`,
    );
    if (process.argv.includes('--required')) process.exitCode = 1;
  } finally {
    await client?.end().catch(() => undefined);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
