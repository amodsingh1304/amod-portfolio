import { CATEGORIES } from '@/lib/content/categories';
import { CATEGORY_IDS, DEFAULT_CATEGORY, type Category } from '@/lib/content/schema';

// Searching the published profiles. No server code here: the search box uses the address too.

export const SEARCH_MAX_LENGTH = 60;
const MAX_WORDS = 6;

export type ProfileQuery = { category?: Category; search?: string; page?: number };

/** The address of the list for a category, search and page, leaving out the defaults. */
export function profilesUrl({ category, search, page = 1 }: ProfileQuery): string {
  const query = new URLSearchParams();
  if (search) query.set('q', search);
  if (category) query.set('category', category);
  if (page > 1) query.set('page', String(page));
  return query.size > 0 ? `/portfolios?${query}` : '/portfolios';
}

/** Search text as typed or taken from the address, tidied. */
export function cleanSearch(value: unknown): string {
  return typeof value === 'string'
    ? value.replace(/\s+/g, ' ').trim().slice(0, SEARCH_MAX_LENGTH).trim()
    : '';
}

/** Letters and digits of any language. Everything else could mean something in a database filter. */
export function searchWords(search: string): string[] {
  return (search.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).slice(0, MAX_WORDS);
}

/** Matches a field of the hero, unless its owner has hidden it: search must not give it away. */
const shownField = (field: string, setting: string, word: string) =>
  `and(data->hero->>${field}.ilike.*${word}*,or(data->settings->hero->>${setting}.is.null,data->settings->hero->>${setting}.neq.false))`;

/**
 * One database filter (PostgREST `or`) per word; a profile must pass them all. A word may be in the
 * username, the name, the title or the category.
 */
export function searchFilters(search: string): string[] {
  return searchWords(search).map((word) => {
    const categories = CATEGORY_IDS.filter(
      (id) => word.length > 2 && CATEGORIES[id].label.toLowerCase().includes(word),
    );
    return [
      `username.ilike.*${word}*`,
      shownField('name', 'showName', word),
      shownField('title', 'showTitle', word),
      ...categories.map((id) => `data->>category.eq.${id}`),
      // Portfolios saved before categories existed count as the default one.
      ...(categories.includes(DEFAULT_CATEGORY) ? ['data->>category.is.null'] : []),
    ].join(',');
  });
}
