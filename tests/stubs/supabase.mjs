// A stand-in for Supabase in the browser tests: a data API with two portfolios, and sign-in for the
// owner of the second. Everything is in memory, so nothing real is ever read or changed.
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
const users = [account('owner', 'owner'), account('newcomer', 'new-person'), account('late', 'test-person')];
const PASSWORD = 'owner test password';

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
function session(user) {
  const expires_at = Math.floor(Date.now() / 1000) + 3600;
  const access_token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user.id, exp: expires_at })}.c2lnbmF0dXJl`;
  return { access_token, refresh_token: 'refresh', token_type: 'bearer', expires_in: 3600, expires_at, user };
}

let broken = false;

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
  const [, path, operator, wanted] = /^([^.]+)\.([a-z]+)\.(.*)$/.exec(filter);
  const value = path.split(/->>?/).reduce((from, key) => from?.[key], entry) ?? null;
  if (operator === 'is') return value === null;
  if (value === null) return false;
  if (operator === 'eq') return String(value) === wanted;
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
      (wanted('data->>category') === undefined || wanted('data->>category') === entry.data.category) &&
      params.getAll('or').every((filter) => passes(entry, `or${filter}`)),
  );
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
      ? found.map(({ username, data }) => ({
          username,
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
  return send(404, { message: 'Not found' });
}).listen(Number(process.env.PORT));
