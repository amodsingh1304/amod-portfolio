import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { readTables, restoreTables } from '../../scripts/backup-database.mjs';
import { tablesIn } from '../../scripts/database.mjs';
import { setUpDatabase } from '../../scripts/setup-database.mjs';

// A real Postgres in memory, with the parts Supabase brings along.

const schema = readFileSync('supabase/schema.sql', 'utf8');
let db: PGlite;
const run = async (sql: string) => (await db.exec(sql)).at(-1)?.rows ?? [];
const [A, B] = ['00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000b'];

beforeAll(async () => {
  db = new PGlite();
  await run(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users (id uuid primary key);
    create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean,
      file_size_limit bigint, allowed_mime_types text[]);
    insert into auth.users values ('${A}'), ('${B}');`);
}, 60_000);

describe('database setup', () => {
  it('creates everything in an empty database, then has nothing to do', async () => {
    expect(tablesIn(schema)).toContain('messages');
    expect(await setUpDatabase(run, schema)).toEqual(tablesIn(schema));
    expect(await run('select id from storage.buckets')).toHaveLength(3);
    expect(await setUpDatabase(run, schema)).toBeNull();
  });

  it('creates only what is missing and keeps the data', async () => {
    await run(`insert into portfolios (user_id, username, data) values ('${A}', 'someone', '{}')`);
    await run('drop table messages');
    expect(await setUpDatabase(run, schema)).toEqual(['messages']);
    expect(await run('select username from portfolios')).toEqual([{ username: 'someone' }]);
  });

  it('runs again when the schema file has changed', async () => {
    const changed = `${schema}\nalter table public.portfolios add column if not exists extra text;`;
    expect(await setUpDatabase(run, changed)).toEqual([]);
    expect(await run('select extra from portfolios')).toHaveLength(1);
    await run('alter table portfolios drop column extra');
    expect(await setUpDatabase(run, schema)).toEqual([]);
  });

  it('changes nothing when a step fails', async () => {
    await run('drop table messages');
    await expect(setUpDatabase(run, `${schema}\nselect no_such_thing();`)).rejects.toThrow();
    expect(await run("select to_regclass('public.messages') as found")).toEqual([{ found: null }]);
    expect(await setUpDatabase(run, schema)).toEqual(['messages']);
  });

  it('numbers new messages after the ones a deleted table had', async () => {
    await run(`insert into conversations (user_a, user_b, started_by, last_message_id)
      values ('${A}', '${B}', '${A}', 7)`);
    await run('drop table messages');
    expect(await setUpDatabase(run, schema)).toEqual(['messages']);
    const send = `insert into messages (conversation_id, sender_id, body)
      select id, '${A}', 'Hi' from conversations returning id`;
    expect(await run(send)).toEqual([{ id: 8 }]);
    // Running the file again leaves the numbers alone.
    await run(schema);
    expect(await run(send)).toEqual([{ id: 9 }]);
    await run('delete from conversations');
  });

  it('adds replies to a table made before there were any', async () => {
    await run('alter table messages drop column reply_to, drop column hidden, drop column deleted_at');
    await run("comment on table portfolios is 'schema from before'");
    expect(await setUpDatabase(run, schema)).toEqual([]);
    await run(`insert into conversations (user_a, user_b, started_by) values ('${A}', '${B}', '${A}')`);
    const say = (text: string, replyTo = 'null') =>
      run(`insert into messages (conversation_id, sender_id, body, reply_to)
        select id, '${A}', '${text}', ${replyTo} from conversations returning id`);
    const [{ id }] = (await say('Question')) as { id: number }[];
    await say('Answer', String(id));
    // Deleting the question keeps the answer.
    await run(`delete from messages where id = ${id}`);
    expect(await run('select body, reply_to, hidden from messages')).toEqual([
      { body: 'Answer', reply_to: null, hidden: false },
    ]);
    await run('delete from conversations');
  });

  it('makes message tables that keep their rules', async () => {
    await run(`insert into conversations (user_a, user_b, started_by) values ('${A}', '${B}', '${A}')`);
    const twice = `insert into conversations (user_a, user_b, started_by) values ('${A}', '${B}', '${B}')`;
    await expect(run(twice)).rejects.toMatchObject({ code: '23505' });
    await run(
      `insert into messages (conversation_id, sender_id, body) select id, '${A}', 'Hi' from conversations`,
    );
    for (const role of ['anon', 'authenticated']) {
      for (const table of ['conversations', 'messages', 'message_blocks', 'message_settings']) {
        const [{ allowed }] = (await run(
          `select has_table_privilege('${role}', 'public.${table}', 'select') as allowed`,
        )) as { allowed: boolean }[];
        expect(allowed, `${role} on ${table}`).toBe(false);
      }
    }
    // Deleting either account takes the conversation with it.
    await run(`delete from auth.users where id = '${B}'`);
    expect(await run('select id from messages')).toEqual([]);
    expect(await run('select username from portfolios')).toHaveLength(1);
  });

  it('saves a copy, and puts back only what is missing', async () => {
    const tables = tablesIn(schema);
    await run(`insert into auth.users values ('${B}')`);
    await run(`insert into conversations (user_a, user_b, started_by) values ('${A}', '${B}', '${A}')`);
    const say = (text: string, replyTo = 'null') =>
      run(`insert into messages (conversation_id, sender_id, body, reply_to)
        select id, '${B}', '${text}', ${replyTo} from conversations returning id`);
    const [{ id }] = (await say("It''s a \\ test")) as { id: number }[];
    await say('Answer', String(id));
    const copy = await readTables(run, tables);
    expect(copy.messages).toHaveLength(2);

    // Everything still there: nothing to add, and later changes stay.
    await run("update portfolios set username = 'renamed'");
    const added = async () =>
      Object.values(await restoreTables(run, tables, copy)).reduce((sum, count) => sum + count.added, 0);
    expect(await added()).toBe(0);
    expect(await run('select username from portfolios')).toEqual([{ username: 'renamed' }]);

    // Tables lost and made again: the rows come back exactly, and numbering goes on after them.
    await run('drop table messages; drop table conversations; drop table portfolios');
    await setUpDatabase(run, schema);
    expect(await added()).toBe(4);
    expect(await readTables(run, tables)).toEqual(copy);
    const [next] = (await say('Next')) as { id: number }[];
    expect(next.id).toBe(id + 2);

    // Someone deleted their account: their conversation does not come back.
    await run(`delete from auth.users where id = '${B}'`);
    const result = await restoreTables(run, tables, copy);
    expect(result.conversations).toEqual({ added: 0, leftOut: 1 });
    expect(result.messages).toEqual({ added: 0, leftOut: 2 });
  });
});
