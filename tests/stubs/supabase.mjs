// A stand-in for Supabase in the browser tests: a data API with a few portfolios and private
// messages, and sign-in for their owners. Everything is in memory, so nothing real is ever read or changed.
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';

const item = (id, fields) => ({ id, ...fields });
const row = (user_id, username, published, data) => ({
  user_id,
  username,
  published,
  data,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00.000Z',
});

const rows = [
  row('test', 'test-person', true, {
    category: 'engineer',
    hero: { name: 'Test Person', title: 'Tester' },
    about: { content: 'Hello from the tests.' },
    sections: [
      {
        id: 'skills',
        kind: 'skills',
        title: 'Skills',
        items: [item('a', { title: 'Tools', tags: ['Git'] })],
      },
      { id: 'experience', kind: 'experience', title: 'Experience', items: [item('b', { title: 'Tester' })] },
      { id: 'projects', kind: 'projects', title: 'Projects', items: [item('c', { title: 'Project one' })] },
    ],
    contact: { email: 'person@example.com' },
  }),
  row('hidden', 'hidden-name', true, {
    category: 'teacher',
    theme: 'forest',
    hero: { name: 'Secret Name', title: 'Secret Title' },
    about: { content: 'A page without a name.' },
    settings: { hero: { showName: false, showTitle: false } },
  }),
  row('owner', 'owner', false, {
    category: 'doctor',
    hero: { name: 'Olive Owner' },
    sections: [{ id: 'services', kind: 'services', title: 'Services', categories: [], items: [] }],
  }),
  // Not published, and in nobody's conversations.
  row('outsider', 'outsider', false, { hero: { name: 'Out Sider' } }),
];

const account = (id, username) => ({
  id,
  aud: 'authenticated',
  role: 'authenticated',
  email: `${id}@example.com`,
  email_confirmed_at: '2026-01-01T00:00:00Z',
  app_metadata: {},
  user_metadata: { username },
  created_at: '2026-01-01T00:00:00Z',
});
// The last two have signed up but not made their portfolio yet; one's username is taken by now.
const users = [
  account('owner', 'owner'),
  account('newcomer', 'new-person'),
  account('late', 'test-person'),
  // The owners of the two published portfolios, for the messages between them.
  account('test', 'test-person'),
  account('hidden', 'hidden-name'),
  account('outsider', 'outsider'),
];
const PASSWORD = 'owner test password';

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
function session(user) {
  const expires_at = Math.floor(Date.now() / 1000) + 3600;
  const access_token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user.id, exp: expires_at })}.c2lnbmF0dXJl`;
  return { access_token, refresh_token: 'refresh', token_type: 'bearer', expires_in: 3600, expires_at, user };
}

let broken = false;

/** Uploaded files by path, and what the pretend AI was last asked. */
const files = new Map();
let asked = null;
const AI_ANSWER = {
  name: 'Olive Owner',
  job_title: 'Dentist',
  about: 'I look after teeth in Pune.',
  location: 'Pune, India',
  skill_groups: [{ group: 'Treatments', skills: ['Root canal', 'Braces'] }],
  experience: [
    {
      company: 'Smile Clinic',
      position: 'Dentist',
      period: '2021 - 2025',
      points: ['Saw patients'],
      tools: [],
    },
  ],
  education: [{ course: 'BDS', school: 'Pune Dental College', result: '', period: '2016 - 2021' }],
  projects: [],
  certificates: [],
};

/** Who is asking, from the token `session` made. */
function userOf(request) {
  const payload = request.headers.authorization?.split('.')[1] ?? '';
  const { sub } = JSON.parse(Buffer.from(payload, 'base64url').toString() || '{}');
  return users.find(({ id }) => id === sub);
}

async function bodyOf(request) {
  let text = '';
  for await (const chunk of request) text += chunk;
  return text ? JSON.parse(text) : {};
}

/** Splits `a,b(c,d)` at the commas outside brackets. */
function parts(list) {
  let depth = 0;
  let current = '';
  const found = [];
  for (const letter of list) {
    if (letter === '(') depth += 1;
    if (letter === ')') depth -= 1;
    if (letter === ',' && depth === 0) {
      found.push(current);
      current = '';
    } else current += letter;
  }
  return [...found, current];
}

/** Whether a row passes a filter such as `or(username.ilike.*a*,data->>category.is.null)`. */
function passes(entry, filter) {
  const group = /^(and|or)\((.*)\)$/.exec(filter);
  if (group) {
    const test = (part) => passes(entry, part);
    return group[1] === 'or' ? parts(group[2]).some(test) : parts(group[2]).every(test);
  }
  const [, path, operator, wanted] = /^([^.]+)\.([a-z]+)\.(.*)$/s.exec(filter);
  const value = path.split(/->>?/).reduce((from, key) => from?.[key], entry) ?? null;
  if (operator === 'is') return value === null;
  if (value === null) return false;
  if (operator === 'eq') return String(value) === wanted;
  if (operator === 'in') return wanted.slice(1, -1).split(',').includes(String(value));
  if (operator === 'lt') return typeof value === 'number' ? value < Number(wanted) : value < wanted;
  if (operator === 'gt') return typeof value === 'number' ? value > Number(wanted) : value > wanted;
  if (operator === 'neq') return String(value) !== wanted;
  if (operator === 'ilike') return String(value).toLowerCase().includes(wanted.slice(1, -1).toLowerCase());
  throw new Error(`Unknown filter: ${filter}`);
}

/** The rows that match filters such as `username=eq.someone`. */
function matching(params) {
  const wanted = (key) => /^eq\.(.*)$/.exec(params.get(key) ?? '')?.[1];
  return rows.filter(
    (entry) =>
      ['user_id', 'username', 'published', 'updated_at'].every(
        (key) => wanted(key) === undefined || wanted(key) === String(entry[key]),
      ) &&
      ['user_id', 'username'].every(
        (key) => !params.get(key)?.startsWith('in.') || passes(entry, `${key}.${params.get(key)}`),
      ) &&
      (wanted('data->>category') === undefined || wanted('data->>category') === entry.data.category) &&
      params.getAll('or').every((filter) => passes(entry, `or${filter}`)),
  );
}

/** The message tables: what a new row gets by default, and what makes a row unique. */
let lastId = 0;
const tables = {
  conversations: {
    rows: [],
    key: ['user_a', 'user_b'],
    defaults: () => ({
      id: randomUUID(),
      created_at: new Date().toISOString(),
      last_message_id: 0,
      last_sender: null,
      last_body: '',
      last_message_at: new Date().toISOString(),
      a_read_id: 0,
      b_read_id: 0,
    }),
  },
  messages: {
    rows: [],
    key: ['id'],
    defaults: () => ({
      id: (lastId += 1),
      hidden: false,
      deleted_at: null,
      created_at: new Date().toISOString(),
    }),
  },
  message_blocks: { rows: [], key: ['blocker_id', 'blocked_id'], defaults: () => ({}) },
  message_settings: { rows: [], key: ['user_id'], defaults: () => ({}) },
};

/** Answers a data API request for one of those tables: the result, or an error with its status. */
async function useTable(table, request, params) {
  const same = (a) => (b) => table.key.every((key) => a[key] === b[key]);
  if (request.method === 'POST') {
    const fresh = { ...table.defaults(), ...(await bodyOf(request)) };
    const existing = table.rows.find(same(fresh));
    if (existing && !request.headers.prefer?.includes('merge-duplicates')) {
      return { status: 409, error: { code: '23505', message: 'duplicate key' } };
    }
    if (existing) Object.assign(existing, fresh);
    else table.rows.push(fresh);
    return { rows: [existing ?? fresh] };
  }
  const settings = ['select', 'order', 'limit', 'offset', 'columns', 'on_conflict'];
  const filters = [...params].filter(([key]) => !settings.includes(key));
  let found = table.rows.filter((entry) =>
    filters.every(([key, value]) => passes(entry, key === 'or' ? `or${value}` : `${key}.${value}`)),
  );
  if (request.method === 'PATCH') {
    const changes = await bodyOf(request);
    for (const entry of found) Object.assign(entry, changes);
  }
  if (request.method === 'DELETE') {
    table.rows = table.rows.filter((entry) => !found.includes(entry));
    // "on delete set null" for answers to a deleted message.
    for (const entry of table.rows)
      if (found.some(({ id }) => id && id === entry.reply_to)) entry.reply_to = null;
  }
  const [column, direction] = params.get('order')?.split('.') ?? [];
  if (column) found = found.toSorted((a, b) => (a[column] - b[column]) * (direction === 'desc' ? -1 : 1));
  return { rows: found.slice(0, Number(params.get('limit') ?? Infinity)) };
}

createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  const route = `${request.method} ${url.pathname}`;
  const send = (status, value) => {
    response.writeHead(status, { 'Content-Type': 'application/json' });
    response.end(value === undefined ? undefined : JSON.stringify(value));
  };

  if (route === 'GET /health') return send(200, {});
  // Lets a test break the database for a while.
  if (route === 'POST /test/database') {
    broken = (await bodyOf(request)).broken;
    return send(200, {});
  }

  if (route === 'POST /auth/v1/token') {
    const { email, password } = await bodyOf(request);
    const user = users.find((entry) => entry.email === email);
    if (user && password === PASSWORD) return send(200, session(user));
    return send(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
  }
  if (['GET /auth/v1/user', 'PUT /auth/v1/user'].includes(route)) {
    const user = userOf(request);
    return user ? send(200, user) : send(401, { error_code: 'bad_jwt', msg: 'Invalid token' });
  }
  if (route === 'POST /auth/v1/logout') return send(204);
  if (route.startsWith('POST /storage/v1/object/list/')) return send(200, []);
  if (route.startsWith('GET /storage/v1/bucket/')) return send(200, { id: 'bucket', name: 'bucket' });
  if (route.startsWith('POST /storage/v1/object/')) {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const path = url.pathname.replace('/storage/v1/object/', '');
    files.set(path, Buffer.concat(chunks));
    return send(200, { Id: path, Key: path });
  }
  const stored = files.get(url.pathname.replace('/storage/v1/object/', ''));
  if (request.method === 'GET' && stored) {
    response.writeHead(200, { 'Content-Type': 'application/pdf' });
    return response.end(stored);
  }

  // Stands in for the AI service, and shows a test what it was sent.
  if (route === 'POST /ai/chat/completions') {
    asked = await bodyOf(request);
    return send(200, { choices: [{ message: { content: JSON.stringify(AI_ANSWER) } }] });
  }
  if (route === 'GET /test/ai') return send(200, asked);

  if (route === 'POST /rest/v1/portfolios') {
    const { user_id, username, published, data } = await bodyOf(request);
    rows.push(row(user_id, username, published, data));
    return send(201, rows.at(-1));
  }
  if (url.pathname === '/rest/v1/portfolios' && ['GET', 'HEAD', 'PATCH'].includes(request.method)) {
    // Only for the owner's own pages, since other tests run at the same time.
    if (broken && url.searchParams.get('user_id') === 'eq.owner')
      return send(500, { message: 'The database is broken' });
    const found = matching(url.searchParams);
    if (request.method === 'HEAD') {
      response.writeHead(200, { 'Content-Range': `*/${found.length}` });
      return response.end();
    }
    if (request.method === 'PATCH') {
      const changes = await bodyOf(request);
      for (const entry of found) Object.assign(entry, changes, { updated_at: new Date().toISOString() });
    }
    const isCard = url.searchParams.get('select')?.includes('hero:');
    const result = isCard
      ? found.map(({ user_id, username, published, data }) => ({
          user_id,
          username,
          published,
          hero: data.hero,
          settings: data.settings ?? null,
          category: data.category,
          theme: data.theme ?? null,
        }))
      : found;
    const single = request.headers.accept?.includes('pgrst.object');
    if (!single) return send(200, result);
    return result.length === 1
      ? send(200, result[0])
      : send(406, { code: 'PGRST116', message: 'Not one row', details: 'The result contains 0 rows' });
  }
  const table = tables[url.pathname.replace('/rest/v1/', '')];
  if (table) {
    const { rows: found, status, error } = await useTable(table, request, url.searchParams);
    if (error) return send(status, error);
    if (!request.headers.accept?.includes('pgrst.object')) return send(200, found);
    return found.length === 1
      ? send(200, found[0])
      : send(406, { code: 'PGRST116', message: 'Not one row', details: 'The result contains 0 rows' });
  }
  const person = /^GET \/auth\/v1\/admin\/users\/(.+)$/.exec(route);
  if (person) {
    const user = users.find(({ id }) => id === person[1]);
    return user ? send(200, user) : send(404, { message: 'User not found' });
  }
  return send(404, { message: 'Not found' });
}).listen(Number(process.env.PORT));
