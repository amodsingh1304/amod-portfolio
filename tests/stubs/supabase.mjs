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

const user = {
  id: 'owner',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'owner@example.com',
  email_confirmed_at: '2026-01-01T00:00:00Z',
  app_metadata: {},
  user_metadata: {},
  created_at: '2026-01-01T00:00:00Z',
};
const PASSWORD = 'owner test password';

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
function session() {
  const expires_at = Math.floor(Date.now() / 1000) + 3600;
  const access_token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: user.id, exp: expires_at })}.c2lnbmF0dXJl`;
  return { access_token, refresh_token: 'refresh', token_type: 'bearer', expires_in: 3600, expires_at, user };
}

let broken = false;

async function bodyOf(request) {
  let text = '';
  for await (const chunk of request) text += chunk;
  return text ? JSON.parse(text) : {};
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
      (!params.get('or') || params.get('or').includes(`eq.${entry.data.category}`)),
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
    if (email === user.email && password === PASSWORD) return send(200, session());
    return send(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
  }
  if (route === 'GET /auth/v1/user') return send(200, user);
  if (route === 'PUT /auth/v1/user') return send(200, user);
  if (route === 'POST /auth/v1/logout') return send(204);
  if (route.startsWith('POST /storage/v1/object/list/')) return send(200, []);

  if (url.pathname === '/rest/v1/portfolios' && ['GET', 'HEAD', 'PATCH'].includes(request.method)) {
    if (broken) return send(500, { message: 'The database is broken' });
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
