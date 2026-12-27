import { describe, expect, it } from 'vitest';
import { referencedFiles, starterContent, toContent } from '@/lib/content/defaults';
import { publishProblem } from '@/lib/content/view';
import { sameInstant, toCard } from '@/lib/portfolios';
import { ownedFilesByBucket, staleUnusedFiles } from '@/lib/storage';
import { oldPortfolio } from '../fixtures/oldPortfolio';

const SUPABASE = 'https://project.supabase.co';
const ALICE = '11111111-1111-1111-1111-111111111111';
const BOB = '22222222-2222-2222-2222-222222222222';
const file = (bucket: string, path: string) => `${SUPABASE}/storage/v1/object/public/${bucket}/${path}`;

describe('content defaults', () => {
  it('starts a new account with their name and empty sections', () => {
    const content = starterContent('Priya Sharma', 'doctor');
    expect(content.hero.name).toBe('Priya Sharma');
    expect(content.category).toBe('doctor');
    expect(content.sections.map((section) => section.title)).toEqual([
      'Specialities',
      'Qualifications',
      'Experience',
      'Clinic & timings',
    ]);
    expect(content.sections.every((section) => section.items.length === 0)).toBe(true);
    expect(referencedFiles(content)).toEqual([]);
  });
});

describe('file cleanup ownership', () => {
  it("only ever deletes files in the user's own folder", () => {
    const urls = [
      file('images', `${ALICE}/photo.jpg`),
      file('resume', `${ALICE}/cv.pdf`),
      file('images', `${BOB}/photo.jpg`), // linked by Alice, but Bob's file
      file('images', 'legacy-photo.jpg'), // the old single-owner site's files
      file('images', `${ALICE}/../${BOB}/photo.jpg`),
      'https://example.com/elsewhere.jpg',
    ];
    const owned = ownedFilesByBucket(urls, ALICE, SUPABASE);
    expect(Object.fromEntries(owned)).toEqual({
      images: [`${ALICE}/photo.jpg`],
      resume: [`${ALICE}/cv.pdf`],
    });
  });

  it('deletes nothing when Supabase is not configured', () => {
    expect(ownedFilesByBucket([file('images', `${ALICE}/a.jpg`)], ALICE, undefined).size).toBe(0);
  });
});

describe('unused file cleanup', () => {
  const DAY = 24 * 60 * 60 * 1000;
  const now = Date.parse('2026-12-15T12:00:00Z');
  const name = (age: number) => `${now - age}-0b6f2a4e-1111-4222-8333-444455556666.jpg`;

  it('removes only old files the portfolio no longer uses', () => {
    const used = name(3 * DAY);
    const old = name(2 * DAY);
    const fresh = name(60 * 1000); // just uploaded, not saved yet
    const stale = staleUnusedFiles(
      [used, old, fresh, 'not-ours.jpg'],
      new Set([`${ALICE}/${used}`]),
      ALICE,
      now,
    );
    expect(stale).toEqual([`${ALICE}/${old}`]);
  });
});

describe('portfolio versions', () => {
  it('matches the same moment however it is written', () => {
    expect(sameInstant('2026-12-15T10:00:00.123456+00:00', '2026-12-15T10:00:00.123456+00:00')).toBe(true);
    expect(sameInstant('2026-12-15T10:00:00.123456+00:00', '2026-12-15T15:30:00.123456+05:30')).toBe(true);
    expect(sameInstant('2026-12-15T10:00:00.1+00:00', '2026-12-15T10:00:00.100000Z')).toBe(true);
  });

  it('tells apart moments a microsecond apart, and garbage', () => {
    expect(sameInstant('2026-12-15T10:00:00.123456+00:00', '2026-12-15T10:00:00.123457+00:00')).toBe(false);
    expect(sameInstant('not a date', '2026-12-15T10:00:00Z')).toBe(false);
  });
});

describe('publishing', () => {
  it('needs a name and something to show', () => {
    expect(publishProblem(starterContent('', 'other'))).toMatch(/name/);
    const named = starterContent('Priya Sharma', 'other');
    expect(publishProblem(named)).toMatch(/empty/);
    expect(publishProblem({ ...named, about: { ...named.about, content: 'Hello' } })).toBeNull();
    expect(publishProblem(toContent(oldPortfolio, 'test'))).toBeNull();
  });

  it('does not count hidden items', () => {
    const sections = toContent(oldPortfolio, 'test').sections.map((section) => ({
      ...section,
      items: section.items.map((item) => ({ ...item, visible: false })),
    }));
    expect(publishProblem({ ...starterContent('Priya', 'other'), sections })).toMatch(/empty/);
  });
});

describe('public cards', () => {
  const hero = { name: 'Priya Sharma', title: 'Dentist', logo: 'https://files.example.com/p.jpg' };

  it('shows the name, title, photo and category', () => {
    expect(toCard({ username: 'priya', hero, settings: null, category: 'doctor', theme: 'forest' })).toEqual({
      username: 'priya',
      name: 'Priya Sharma',
      title: 'Dentist',
      photo: 'https://files.example.com/p.jpg',
      category: 'doctor',
      theme: 'forest',
    });
  });

  it('leaves out what the owner has hidden, and survives bad data', () => {
    const settings = { hero: { showName: false, showTitle: false, showLogo: false } };
    expect(toCard({ username: 'priya', hero, settings, category: null })).toMatchObject({
      name: '',
      title: '',
      photo: '',
    });
    expect(
      toCard({ username: 'priya', hero: { name: 5, title: [] }, settings, category: 'x' }),
    ).toMatchObject({
      username: 'priya',
      name: '',
    });
  });
});
