import { describe, expect, it } from 'vitest';
import { downloadUrl, safeUrl } from '@/lib/url';

describe('safeUrl', () => {
  it.each([
    ['https://example.com/a?b=1', 'https://example.com/a?b=1'],
    ['http://example.com', 'http://example.com'],
    ['  https://example.com  ', 'https://example.com'],
    ['github.com/me', 'https://github.com/me'],
    ['www.linkedin.com/in/me', 'https://www.linkedin.com/in/me'],
  ])('keeps the web link %s', (input, expected) => {
    expect(safeUrl(input)).toBe(expected);
  });

  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'data:text/html,<script>',
    'vbscript:msgbox',
    'mailto:me@example.com',
    'java\tscript:alert(1)',
    'https://exa mple.com',
    'https://example.com\\@evil.com',
    '//evil.com',
    'not a url',
    'localhost:3000',
    '',
  ])('rejects %j', (input) => {
    expect(safeUrl(input)).toBe('');
  });

  it('rejects non-strings', () => {
    expect(safeUrl(undefined)).toBe('');
    expect(safeUrl(42)).toBe('');
    expect(safeUrl({ href: 'https://example.com' })).toBe('');
  });

  it('allows same-site paths only when asked', () => {
    expect(safeUrl('/uploads/me.jpg')).toBe('');
    expect(safeUrl('/uploads/me.jpg', { allowRelative: true })).toBe('/uploads/me.jpg');
    expect(safeUrl('//evil.com/x.jpg', { allowRelative: true })).toBe('');
  });
});

describe('downloadUrl', () => {
  it('adds an encoded download name', () => {
    expect(downloadUrl('https://x.co/a.pdf', 'My CV.pdf')).toBe('https://x.co/a.pdf?download=My%20CV.pdf');
    expect(downloadUrl('https://x.co/a.pdf?v=1', '')).toBe('https://x.co/a.pdf?v=1&download=document.pdf');
  });
});
