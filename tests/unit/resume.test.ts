import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { askForJson } from '@/lib/ai';
import {
  addSuggestions,
  answerSchema,
  detailsFrom,
  startsTicked,
  suggestionsFor,
} from '@/lib/content/resumeImport';
import { parseContent } from '@/lib/content/schema';
import {
  ANSWER_FORMAT,
  MAX_CHARS,
  profileLinks,
  readPdf,
  readResume,
  withoutContactDetails,
} from '@/lib/resume';
import { makePdf } from '../stubs/pdf.mjs';

const answer = {
  name: 'Asha Rao',
  job_title: 'Java Developer',
  about: 'I build payment systems.',
  location: 'Pune, India',
  skill_groups: [
    { group: 'Languages', skills: ['Java', 'SQL'] },
    { group: 'Cloud', skills: ['AWS'] },
  ],
  experience: [
    {
      company: 'ABC',
      position: 'Developer',
      period: '2022 - 2024',
      points: ['Built APIs'],
      tools: ['Spring'],
    },
  ],
  education: [{ course: 'B.Tech', school: 'Pune University', result: '8.4 CGPA', period: '2018 - 2022' }],
  projects: [],
  certificates: [],
};
const details = detailsFrom(answerSchema.parse(answer), { github: 'https://github.com/asha', linkedin: '' });

function portfolio(input: unknown) {
  const result = parseContent(input);
  if (!result.success) throw new Error(result.error.message);
  return result.data;
}
const bytes = (file: Buffer) => new Uint8Array(file);
const resumeLines = [
  'Asha Rao',
  'asha.rao@example.com | +91 98765 43210',
  'Java Developer at ABC, 2022 - 2024',
  'Built payment APIs with Java (Spring Boot) for three banks.',
  'B.Tech, Pune University, 2018 - 2022, 8.4 CGPA',
];

describe('reading a PDF', () => {
  it('returns its lines and links', async () => {
    const { text, links } = await readPdf(
      bytes(makePdf(resumeLines, 'https://www.linkedin.com/in/asha-rao')),
    );
    expect(text.split('\n')).toEqual(resumeLines);
    expect(links).toEqual(['https://www.linkedin.com/in/asha-rao']);
  });

  it('explains a file that is not a real PDF', async () => {
    await expect(readPdf(bytes(Buffer.from('%PDF-1.4 broken')))).rejects.toMatchObject({ status: 422 });
  });
});

describe('contact details', () => {
  it('are taken out before the AI sees the text', () => {
    for (const phone of [
      '+91 98765 43210',
      '+91-9876543210',
      '9876543210',
      '(080) 4567 8901',
      '+1 (415) 555-0132',
    ]) {
      expect(withoutContactDetails(`Call ${phone} now`), phone).toBe('Call  now');
    }
    expect(withoutContactDetails('Mail: asha.rao+cv@mail.example.co.in, Pune')).toBe('Mail: , Pune');
  });

  it('leaves years, marks and amounts alone', () => {
    for (const text of [
      '2018 - 2022',
      '2018-2022',
      '2018 2019 2020',
      '8.4 CGPA',
      '1,20,000 users',
      '03/2021 - 04/2023',
    ])
      expect(withoutContactDetails(text)).toBe(text);
  });

  it('finds the profile pages, not a project page', () => {
    expect(
      profileLinks('linkedin.com/in/asha-rao github.com/asha/bank-app', ['https://github.com/asha']),
    ).toEqual({
      github: 'https://github.com/asha',
      linkedin: 'https://linkedin.com/in/asha-rao',
    });
    expect(profileLinks('github.com/asha/bank-app', [])).toEqual({ github: '', linkedin: '' });
  });
});

describe('the AI', () => {
  const reply = (status: number, body: unknown, headers = {}) =>
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(body), { status, headers }));
  const said = (value: unknown) => ({ choices: [{ message: { content: JSON.stringify(value) } }] });
  const question = { instructions: 'x', text: 'y', name: 'z', format: {} };

  beforeEach(() => {
    vi.stubEnv('GROQ_API_KEY', 'test-only');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => vi.unstubAllEnvs());

  it('gets the text without contact details, and its answer becomes portfolio details', async () => {
    const fetched = reply(200, said(answer));
    const count = vi.fn(async () => undefined);
    const { details: read, shortened } = await readResume(bytes(makePdf(resumeLines)), count);
    const sent = String(fetched.mock.calls[0][1]?.body);
    expect(sent).toContain('payment APIs');
    expect(sent).not.toMatch(/asha\.rao@|98765/);
    expect(read).toMatchObject({ name: 'Asha Rao', title: 'Java Developer' });
    expect(shortened).toBe(false);
    expect(count).toHaveBeenCalledOnce();
  });

  it('is not asked about a PDF without text', async () => {
    const fetched = reply(200, said(answer));
    const count = vi.fn(async () => undefined);
    await expect(readResume(bytes(makePdf([])), count)).rejects.toMatchObject({ status: 422 });
    expect(fetched).not.toHaveBeenCalled();
    expect(count).not.toHaveBeenCalled();
  });

  it('gets only the first part of a very long resume', async () => {
    const fetched = reply(200, said(answer));
    const lines = Array.from({ length: 50 }, (_, i) => `Line ${i} ${'worked on many things '.repeat(12)}`);
    const { shortened } = await readResume(bytes(makePdf(lines)), async () => undefined);
    const { messages } = JSON.parse(String(fetched.mock.calls[0][1]?.body));
    expect(shortened).toBe(true);
    expect(messages[1].content.length).toBeLessThan(MAX_CHARS + 50);
  });

  it('says when the free limit is used up, busy, or the answer is broken', async () => {
    reply(429, {}, { 'retry-after': '20' });
    await expect(askForJson(question)).rejects.toThrow('try again in a minute');
    reply(429, {}, { 'retry-after': '4000' });
    await expect(askForJson(question)).rejects.toThrow('try again tomorrow');
    reply(401, { error: { code: 'invalid_api_key' } });
    await expect(askForJson(question)).rejects.toMatchObject({ status: 502 });
    reply(200, { choices: [{ message: { content: '{"name": "As' } }] });
    await expect(askForJson(question)).rejects.toThrow('incomplete');
  });

  it('is asked for exactly the fields that are read', () => {
    expect(Object.keys(ANSWER_FORMAT.properties)).toEqual(Object.keys(answerSchema.shape));
  });
});

describe('adding the details', () => {
  const ids = (content: ReturnType<typeof portfolio>) =>
    suggestionsFor(content, details).flatMap((group) => group.suggestions);

  it('fills an empty portfolio, and the result can be saved', () => {
    const empty = portfolio({ category: 'engineer', sections: [] });
    const chosen = new Set(
      ids(empty)
        .filter(startsTicked)
        .map(({ id }) => id),
    );
    const filled = addSuggestions(empty, details, chosen);
    expect(filled.hero).toMatchObject({ name: 'Asha Rao', title: 'Java Developer' });
    expect(filled.contact).toMatchObject({ location: 'Pune, India', github: 'https://github.com/asha' });
    expect(filled.sections.map(({ kind, items }) => [kind, items.length])).toEqual([
      ['skills', 2],
      ['experience', 1],
      ['education', 1],
    ]);
    expect(parseContent(filled).data).toEqual(filled);
  });

  it('never ticks what would replace or repeat something, and keeps what is there', () => {
    const own = portfolio({
      category: 'engineer',
      hero: { name: 'Asha R.' },
      about: { content: 'My own words.' },
      sections: [
        { id: 'work', kind: 'experience', title: 'Work', items: [{ title: 'developer', subtitle: 'ABC' }] },
        { id: 'skills', kind: 'skills', title: 'Skills', items: [{ title: 'Mine', tags: ['java', 'sql'] }] },
      ],
    });
    const suggestions = ids(own);
    const unticked = suggestions.filter((s) => !startsTicked(s)).map(({ id }) => id);
    expect(unticked).toEqual(['name', 'about', 'skills-0', 'experience-0']);

    const ticked = new Set(suggestions.filter(startsTicked).map(({ id }) => id));
    const filled = addSuggestions(own, details, ticked);
    expect(filled.hero.name).toBe('Asha R.');
    expect(filled.about.content).toBe('My own words.');
    expect(filled.sections[0]).toEqual(own.sections[0]);
    expect(filled.sections[1].items.map((item) => item.title)).toEqual(['Mine', 'Cloud']);
    expect(addSuggestions(own, details, new Set(['about'])).about.content).toBe('I build payment systems.');
    expect(addSuggestions(own, details, new Set())).toEqual(own);
  });

  it('survives an answer with wrong or missing values', () => {
    const odd = answerSchema.parse({
      ...answer,
      name: null,
      experience: 'none',
      skill_groups: [{ group: 'A', skills: ['x', 'x', 5, ''] }],
    });
    expect(odd.name).toBe('');
    expect(odd.experience).toEqual([]);
    expect(odd.skill_groups[0].skills).toEqual(['x']);
  });
});
