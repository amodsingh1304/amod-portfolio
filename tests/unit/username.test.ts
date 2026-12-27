import { describe, expect, it } from 'vitest';
import { isUsername, normalizeUsername, usernameProblem } from '@/lib/username';

describe('usernames', () => {
  it('accepts lowercase letters, digits and inner hyphens', () => {
    for (const name of ['amod', 'amod-singh', 'dev42', 'a1b', 'x'.repeat(30)]) {
      expect(usernameProblem(name), name).toBeNull();
    }
  });

  it('rejects bad shapes', () => {
    for (const name of [
      '',
      'ab',
      'x'.repeat(31),
      'Amod',
      '-amod',
      'amod-',
      'am--od',
      'am od',
      'am_od',
      'amod.',
    ]) {
      expect(usernameProblem(name), name).not.toBeNull();
    }
    expect(usernameProblem(undefined)).not.toBeNull();
  });

  it('keeps routes and misleading names for the site', () => {
    for (const name of ['dashboard', 'login', 'signup', 'api', 'admin', 'demo', 'forgot-password', 'auth']) {
      expect(usernameProblem(name), name).toMatch(/reserved/);
      expect(isUsername(name)).toBe(false);
    }
  });

  it('normalizes what people type', () => {
    expect(normalizeUsername('  Amod-Singh ')).toBe('amod-singh');
  });
});
