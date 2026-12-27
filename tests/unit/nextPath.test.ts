import { describe, expect, it } from 'vitest';
import { safeNextPath } from '@/lib/url';

describe('where to go after signing in', () => {
  it('keeps paths on this site', () => {
    for (const path of ['/dashboard', '/dashboard/account?reset=1', '/amod#projects', '/']) {
      expect(safeNextPath(path), path).toBe(path);
    }
  });

  it('never leaves the site', () => {
    const tricks = [
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      '/\t/evil.example',
      '/\n/evil.example',
      '/\r\n/evil.example',
      '\t//evil.example',
      '/.//evil.example',
      '/x/..//evil.example',
      'javascript:alert(1)',
      '',
      undefined,
      ['/dashboard'],
    ];
    for (const trick of tricks) expect(safeNextPath(trick), JSON.stringify(trick)).toBe('/dashboard');
  });
});
