// Saves a copy of the site's data on this computer, or puts a saved copy back:
//   npm run db:backup
//   npm run db:restore -- backups/2026-12-30T10-00-00
// A copy holds every table and every uploaded file. It has private messages in it, so git ignores it:
// keep it private. Passwords are not in it. Restoring only adds rows that are missing. It never
// changes or deletes one, and leaves out rows of accounts that no longer exist.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ROOT,
  SCHEMA_FILE,
  loadSettings,
  reasonOf,
  tablesIn,
  urlProblem,
  withDatabase,
} from './database.mjs';

/** Every table's rows, all from the same moment. */
export async function readTables(run, tables) {
  const copy = {};
  await run('begin isolation level repeatable read read only');
  try {
    for (const table of tables) {
      // Postgres writes the JSON, so times and numbers keep their exact value.
      const [{ rows }] = await run(`select coalesce(json_agg(t), '[]')::text as rows from public.${table} t`);
      copy[table] = JSON.parse(rows);
    }
  } finally {
    await run('rollback');
  }
  return copy;
}

const quote = (text) => `'${text.replaceAll("'", "''")}'`;

/** Adds the rows that are missing. Resolves to how many were added and left out, per table. */
export async function restoreTables(run, tables, copy) {
  const result = {};
  await run('begin');
  try {
    // As they were written, whatever this connection's own setting is.
    await run('set local standard_conforming_strings = on');
    for (const table of tables) {
      const count = (result[table] = { added: 0, leftOut: 0 });
      // Oldest first, so a message comes after the one it answers.
      const rows = (copy[table] ?? []).toSorted((a, b) => (table === 'messages' ? a.id - b.id : 0));
      for (const row of rows) {
        const names = Object.keys(row);
        if (!names.every((name) => /^\w+$/.test(name))) throw new Error(`Unexpected column in ${table}`);
        const columns = names.map((name) => `"${name}"`).join(', ');
        await run('savepoint one_row');
        try {
          const added = await run(
            `insert into public.${table} (${columns}) overriding system value
               select ${columns} from jsonb_populate_record(null::public.${table}, ${quote(JSON.stringify(row))}::jsonb)
               on conflict do nothing returning 1`,
          );
          count.added += added.length;
        } catch (error) {
          // It belongs to an account, or answers a message, that is gone.
          if (error?.code !== '23503') throw error;
          await run('rollback to savepoint one_row');
          count.leftOut += 1;
        }
      }
    }
    await run(
      `select setval(pg_get_serial_sequence('public.messages', 'id'), latest.id)
         from (select max(id) as id from public.messages) as latest where latest.id > 0`,
    );
    await run('commit');
  } catch (error) {
    await run('rollback');
    throw error;
  }
  return result;
}

/** Downloads every uploaded file. Resolves to how many were saved and how many could not be. */
async function saveFiles(files, folder) {
  let saved = 0;
  const failed = [];
  for (const { bucket_id: bucket, name } of files) {
    const target = resolve(folder, bucket, name);
    try {
      if (!target.startsWith(resolve(folder))) throw new Error('unexpected name');
      const path = [bucket, ...name.split('/')].map(encodeURIComponent).join('/');
      const response = await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/public/${path}`, {
        signal: AbortSignal.timeout(30_000),
      });
      if (!response.ok) throw new Error(`status ${response.status}`);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, Buffer.from(await response.arrayBuffer()));
      saved += 1;
    } catch (error) {
      failed.push(`${bucket}/${name} (${error.message})`);
    }
  }
  return { saved, failed };
}

async function main() {
  loadSettings();
  const url = process.env.DATABASE_URL;
  const problem = urlProblem(url);
  const [action, from] = process.argv.slice(2);
  const tables = tablesIn(readFileSync(SCHEMA_FILE, 'utf8'));
  try {
    if (problem) throw new Error(problem);
    if (action === 'restore') {
      if (!from)
        throw new Error('say which copy, for example: npm run db:restore -- backups/2026-12-30T10-00-00');
      const copy = JSON.parse(readFileSync(resolve(ROOT, from, 'tables.json'), 'utf8'));
      const result = await withDatabase(url, (run) => restoreTables(run, tables, copy));
      for (const [table, { added, leftOut }] of Object.entries(result)) {
        console.warn(
          `${table}: ${added} added${leftOut ? `, ${leftOut} left out (account or message is gone)` : ''}`,
        );
      }
      return;
    }

    const { copy, files } = await withDatabase(url, async (run) => ({
      copy: await readTables(run, tables),
      files: await run('select bucket_id, name from storage.objects order by bucket_id, name'),
    }));
    const name = `backups/${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}`;
    mkdirSync(ROOT + name, { recursive: true });
    writeFileSync(`${ROOT}${name}/tables.json`, JSON.stringify(copy, null, 2));
    const { saved, failed } = await saveFiles(files, `${ROOT}${name}/files`);
    for (const [table, rows] of Object.entries(copy)) console.warn(`${table}: ${rows.length}`);
    console.warn(
      `uploaded files: ${saved}\nSaved in ${name}. It has private messages in it: keep it private.`,
    );
    if (failed.length > 0) throw new Error(`these files could not be saved:\n${failed.join('\n')}`);
  } catch (error) {
    console.error(
      `${action === 'restore' ? 'Restore' : 'Backup'} failed: ${reasonOf(error, url || 'DATABASE_URL')}`,
    );
    process.exitCode = 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
