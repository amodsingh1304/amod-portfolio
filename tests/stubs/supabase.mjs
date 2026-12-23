// A stand-in for Supabase's data API in the browser tests: one published portfolio, no accounts.
import { createServer } from 'node:http';

const username = 'test-person';
const item = (id, fields) => ({ id, ...fields });
const data = {
  category: 'engineer',
  hero: { name: 'Test Person', title: 'Tester' },
  about: { content: 'Hello from the tests.' },
  sections: [
    { id: 'skills', kind: 'skills', title: 'Skills', items: [item('a', { title: 'Tools', tags: ['Git'] })] },
    { id: 'experience', kind: 'experience', title: 'Experience', items: [item('b', { title: 'Tester' })] },
    { id: 'projects', kind: 'projects', title: 'Projects', items: [item('c', { title: 'Project one' })] },
  ],
  contact: { email: 'person@example.com' },
};

createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost');
  response.setHeader('Content-Type', 'application/json');
  if (url.pathname === '/health') return response.end('{}');
  if (request.method !== 'GET' || url.pathname !== '/rest/v1/portfolios') {
    response.statusCode = 404;
    return response.end('{"message":"Not found"}');
  }
  const wanted = url.searchParams.get('username');
  const category = url.searchParams.get('data->>category');
  const isCard = url.searchParams.get('select')?.includes('hero:');
  const row = isCard
    ? { username, hero: data.hero, settings: null, category: data.category }
    : { user_id: 'test', username, data, published: true, updated_at: '2026-01-01T00:00:00Z' };
  const matches =
    (!wanted || wanted === `eq.${username}`) && (!category || category === `eq.${data.category}`);
  response.end(JSON.stringify(matches ? [row] : []));
}).listen(Number(process.env.PORT));
