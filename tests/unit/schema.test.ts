import { describe, expect, it } from 'vitest';
import seed from '@/lib/content/seed.json';
import { describeIssues, parseContent } from '@/lib/content/schema';

function parse(input: unknown) {
  const result = parseContent(input);
  if (!result.success) throw new Error(describeIssues(result.error).join('\n'));
  return result.data;
}

describe('parseContent', () => {
  it('fills every field from an empty object', () => {
    const content = parse({});
    expect(content.hero).toEqual({ name: '', title: '', headline: '', logo: '' });
    expect(content.skills.categories).toEqual([]);
    expect(content.resume).toEqual({ url: '', fileName: '' });
    expect(content.settings.showHero).toBe(true);
    expect(content.settings.hero.showLogo).toBe(true);
    expect(content.settings.contact.showEmail).toBe(true);
  });

  it('parses the bundled seed content', () => {
    const content = parse(seed);
    expect(content.hero.name).toBe('Amod Kumar Singh');
    expect(content.projects.length).toBeGreaterThan(0);
    expect(content.projects.every((project) => project.id && project.visible)).toBe(true);
  });

  it('migrates the old hero/about split and settings arrays', () => {
    const content = parse({
      hero: { name: 'A B', title: 'Dev', description: 'Legacy text', statistics: { years: 2 } },
      skills: {
        categories: [
          { title: 'One', skills: ['x'] },
          { title: 'Two', skills: [] },
        ],
      },
      experience: { company: 'Solo Inc', description: 'line one\nline two' },
      projects: [{ title: 'P', demoLink: 'https://old.example.com' }],
      settings: {
        showAbout: false,
        about: { showName: false },
        skills: { showCategories: [true, false] },
        experience: { showItems: [false] },
      },
    });

    expect(content.about.content).toBe('Legacy text');
    expect(content.about.statistics.years).toBe('2');
    expect(content.settings.showHero).toBe(false);
    expect(content.settings.hero.showName).toBe(false);
    expect(content.skills.categories.map((c) => c.visible)).toEqual([true, false]);
    expect(content.experience).toHaveLength(1);
    expect(content.experience[0]).toMatchObject({ company: 'Solo Inc', visible: false });
    expect(content.experience[0].description).toEqual(['line one', 'line two']);
    expect(content.projects[0]).not.toHaveProperty('demoLink');
  });

  it('keeps existing item ids and creates missing ones', () => {
    const content = parse({ projects: [{ id: 'keep-me', title: 'A' }, { title: 'B' }] });
    expect(content.projects[0].id).toBe('keep-me');
    expect(content.projects[1].id).toMatch(/\S+/);
  });

  it('removes blank list entries and trims text', () => {
    const content = parse({ projects: [{ title: '  Spaced  ', features: ['a', '', '  ', 'b'] }] });
    expect(content.projects[0].title).toBe('Spaced');
    expect(content.projects[0].features).toEqual(['a', 'b']);
  });

  it('sanitizes links', () => {
    const content = parse({
      hero: { logo: 'javascript:alert(1)' },
      contact: { github: 'github.com/me', linkedin: 'data:text/html,hi' },
      projects: [{ link: 'https://example.com/x', document: { url: 'javascript:x', fileName: 'a.pdf' } }],
      resume: { url: 'http://files.example.com/cv.pdf', fileName: 'cv.pdf' },
    });
    expect(content.hero.logo).toBe('');
    expect(content.contact.github).toBe('https://github.com/me');
    expect(content.contact.linkedin).toBe('');
    expect(content.projects[0].link).toBe('https://example.com/x');
    expect(content.projects[0].document).toEqual({ url: '', fileName: '' });
    expect(content.resume.url).toBe('http://files.example.com/cv.pdf');
  });

  it('allows a same-site path only for the profile photo', () => {
    const content = parse({ hero: { logo: '/uploads/me.jpg' }, projects: [{ link: '/somewhere' }] });
    expect(content.hero.logo).toBe('/uploads/me.jpg');
    expect(content.projects[0].link).toBe('');
  });

  it('rejects oversized text and invalid emails with readable messages', () => {
    const result = parseContent({ hero: { name: 'x'.repeat(101) }, contact: { email: 'not-an-email' } });
    expect(result.success).toBe(false);
    if (result.success) return;
    const messages = describeIssues(result.error);
    expect(messages).toContain('hero.name: Must be 100 characters or fewer');
    expect(messages).toContain('contact.email: Enter a valid email address');
  });

  it('rejects wrong types instead of crashing later', () => {
    expect(parseContent({ skills: { categories: 'oops' } }).success).toBe(false);
    expect(parseContent({ projects: [{ title: { nested: true } }] }).success).toBe(false);
  });
});
