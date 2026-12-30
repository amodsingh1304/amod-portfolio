// Creates whatever supabase/schema.sql describes and the database does not have yet. Runs by itself
// before `npm run dev`, `npm run build` and `npm start` when DATABASE_URL is set, or by hand:
//   npm run db:setup
// It never deletes anything, and a problem here never stops the site from starting.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SCHEMA_FILE, loadSettings, reasonOf, tablesIn, urlProblem, withDatabase } from './database.mjs';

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
  loadSettings();
  const url = process.env.DATABASE_URL;
  const required = process.argv.includes('--required');
  const problem = urlProblem(url);
  if (problem) {
    // Leaving DATABASE_URL out is fine: the tables can also be made by hand.
    if (url || required) console.error(`Database setup skipped: ${problem}`);
    if (required) process.exitCode = 1;
    return;
  }
  try {
    const schema = readFileSync(SCHEMA_FILE, 'utf8');
    const created = await withDatabase(url, (run) => setUpDatabase(run, schema));
    if (created === null) console.warn('Database: everything is there.');
    else if (created.length > 0) console.warn(`Database: created ${created.join(', ')}.`);
    else console.warn('Database: brought up to date.');
  } catch (error) {
    console.error(`Database setup failed, starting anyway: ${reasonOf(error, url)}`);
    if (required) process.exitCode = 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
