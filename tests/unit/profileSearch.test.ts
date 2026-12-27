import { describe, expect, it } from 'vitest';
import { cleanSearch, profilesUrl, searchFilters, searchWords } from '@/lib/profileSearch';

describe('searching profiles', () => {
  it('tidies what was typed', () => {
    expect(cleanSearch('  Priya   Sharma ')).toBe('Priya Sharma');
    expect(cleanSearch('x'.repeat(200))).toHaveLength(60);
    for (const value of [undefined, ['a', 'b'], 5]) expect(cleanSearch(value)).toBe('');
  });

  it('keeps only letters and digits, in any language', () => {
    expect(searchWords("@new-person, O'Brien")).toEqual(['new', 'person', 'o', 'brien']);
    expect(searchWords('प्रिया शर्मा')).toEqual(['प्रिया', 'शर्मा']);
    expect(searchWords('a),published.eq.false,(%_*"\\')).toEqual(['a', 'published', 'eq', 'false']);
    expect(searchWords('%*,()')).toEqual([]);
    expect(searchWords('a b c d e f g h')).toHaveLength(6);
  });

  it('makes one filter per word, and none for an empty search', () => {
    expect(searchFilters('')).toEqual([]);
    expect(searchFilters('priya dentist')).toHaveLength(2);
  });

  it('looks in a name or title only when it is shown', () => {
    const [filter] = searchFilters('priya');
    expect(filter).toContain('username.ilike.*priya*');
    for (const [field, setting] of [
      ['name', 'showName'],
      ['title', 'showTitle'],
    ]) {
      expect(filter).toContain(
        `and(data->hero->>${field}.ilike.*priya*,or(data->settings->hero->>${setting}.is.null,data->settings->hero->>${setting}.neq.false))`,
      );
    }
  });

  it('finds a category by its name, counting old portfolios as the default one', () => {
    expect(searchFilters('doctor')[0]).toContain('data->>category.eq.doctor');
    expect(searchFilters('doctor')[0]).not.toContain('category.is.null');
    expect(searchFilters('engineer')[0]).toContain('data->>category.is.null');
    expect(searchFilters('e')[0]).not.toContain('category');
  });

  it('keeps the search, category and page in the address', () => {
    expect(profilesUrl({})).toBe('/portfolios');
    expect(profilesUrl({ category: 'doctor', search: 'a b', page: 2 })).toBe(
      '/portfolios?q=a+b&category=doctor&page=2',
    );
  });
});
