import { describe, expect, it } from 'vitest';
import { contactMessageSchema } from '@/lib/contact';
import { describeIssues, parseContent } from '@/lib/content/schema';
import { initialsOf, navItemsOf, paragraphsOf, summaryOf, visibleResume } from '@/lib/content/view';
import { cleanFileName, detectFileType } from '@/lib/fileType';
import { HttpError, isSameOrigin, readJson } from '@/lib/http';
import { isUploadKind } from '@/lib/uploads';

const bytes = (...values: (number | string)[]) =>
  new Uint8Array(values.flatMap((v) => (typeof v === 'string' ? [...v].map((c) => c.charCodeAt(0)) : [v])));

describe('detectFileType', () => {
  it('recognises files by their first bytes', () => {
    expect(detectFileType(bytes('%PDF-1.7'))).toBe('pdf');
    expect(detectFileType(bytes(0x89, 'PNG', 0x0d, 0x0a))).toBe('png');
    expect(detectFileType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('jpeg');
    expect(detectFileType(bytes('RIFF', 0, 0, 0, 0, 'WEBP'))).toBe('webp');
  });

  it('rejects anything else, whatever its name', () => {
    expect(detectFileType(bytes('<svg xmlns='))).toBeNull();
    expect(detectFileType(bytes('<html>'))).toBeNull();
    expect(detectFileType(bytes())).toBeNull();
  });
});

describe('cleanFileName', () => {
  it('strips paths and odd characters', () => {
    expect(cleanFileName('../../etc/passwd', 'x')).toBe('passwd');
    expect(cleanFileName('C:\\Users\\me\\My CV (final).pdf', 'x')).toBe('My CV (final).pdf');
    expect(cleanFileName('<script>.pdf', 'x')).toBe('_script_.pdf');
    expect(cleanFileName('', 'resume.pdf')).toBe('resume.pdf');
  });
});

describe('isUploadKind', () => {
  it('accepts only known kinds', () => {
    expect(isUploadKind('resume')).toBe(true);
    expect(isUploadKind('image')).toBe(true);
    expect(isUploadKind('toString')).toBe(false);
    expect(isUploadKind(null)).toBe(false);
  });
});

describe('contactMessageSchema', () => {
  it('accepts a normal message and flattens newlines in the name', () => {
    const result = contactMessageSchema.parse({
      name: ' Ann\r\nBcc: x ',
      email: 'ann@example.com',
      message: ' Hi ',
    });
    expect(result).toEqual({ name: 'Ann Bcc: x', email: 'ann@example.com', message: 'Hi' });
  });

  it('rejects missing, invalid or oversized fields', () => {
    expect(contactMessageSchema.safeParse({ name: '', email: 'a@b.co', message: 'x' }).success).toBe(false);
    expect(contactMessageSchema.safeParse({ name: 'A', email: 'a@b', message: 'x' }).success).toBe(false);
    expect(
      contactMessageSchema.safeParse({ name: 'A', email: 'a@b.co', message: 'x'.repeat(5001) }).success,
    ).toBe(false);
    expect(contactMessageSchema.safeParse(null).success).toBe(false);
  });
});

describe('view helpers', () => {
  const content = (() => {
    const result = parseContent({
      hero: { name: 'Amod Kumar Singh', title: 'Developer' },
      about: { content: 'First   paragraph.\n\n\nSecond paragraph.' },
      resume: { url: 'https://files.example.com/cv.pdf', fileName: 'cv.pdf' },
      skills: { categories: [{ title: 'Hidden', skills: ['x'] }] },
      experience: [{ company: 'Acme' }],
      contact: { email: 'a@example.com' },
      settings: { showSkills: false },
    });
    if (!result.success) throw new Error(describeIssues(result.error).join());
    return result.data;
  })();

  it('builds initials', () => {
    expect(initialsOf('Amod Kumar Singh')).toBe('AS');
    expect(initialsOf('madonna')).toBe('MA');
    expect(initialsOf('  ')).toBe('·');
  });

  it('splits paragraphs on blank lines', () => {
    expect(paragraphsOf(content.about.content)).toEqual(['First   paragraph.', 'Second paragraph.']);
  });

  it('summarises for meta descriptions', () => {
    expect(summaryOf(content)).toBe('First paragraph.');
    expect(summaryOf(content, 10)).toBe('First par…');
  });

  it('lists only sections visitors can see in the nav', () => {
    expect(navItemsOf(content).map((item) => item.id)).toEqual(['about', 'experience', 'contact']);
  });

  it('offers the resume only when shown and uploaded', () => {
    expect(visibleResume(content)?.fileName).toBe('cv.pdf');
    expect(visibleResume({ ...content, settings: { ...content.settings, showResume: false } })).toBeNull();
  });
});

describe('http helpers', () => {
  const post = (headers: Record<string, string>, body = '{}') =>
    new Request('https://site.example/api', { method: 'POST', headers, body });

  it('checks the Origin header against the host', () => {
    expect(isSameOrigin(post({ origin: 'https://site.example', host: 'site.example' }))).toBe(true);
    expect(isSameOrigin(post({ origin: 'https://evil.example', host: 'site.example' }))).toBe(false);
    expect(isSameOrigin(post({ origin: 'null', host: 'site.example' }))).toBe(false);
    expect(isSameOrigin(post({ host: 'site.example' }))).toBe(true);
  });

  it('reads JSON within a size limit', async () => {
    await expect(readJson(post({}, '{"a":1}'), 100)).resolves.toEqual({ a: 1 });
    await expect(readJson(post({}, 'nope'), 100)).rejects.toMatchObject({ status: 400 });
    await expect(readJson(post({}, JSON.stringify({ a: 'x'.repeat(200) })), 100)).rejects.toBeInstanceOf(
      HttpError,
    );
  });
});
