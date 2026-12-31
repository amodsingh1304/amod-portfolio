// Usernames become portfolio addresses (/amod). No dependencies: shared by forms and the API.

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 30;

/** Lowercase letters, digits and inner hyphens. Matches the check constraint in supabase/schema.sql. */
const PATTERN = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;

/** Top-level paths the site uses now or may need later, plus names that would mislead visitors. */
const RESERVED = new Set([
  'about',
  'account',
  'admin',
  'api',
  'app',
  'auth',
  'blog',
  'contact',
  'dashboard',
  'delete-account',
  'demo',
  'docs',
  'explore',
  'forgot-password',
  'help',
  'home',
  'icon',
  'icons',
  'index',
  'install',
  'login',
  'logout',
  'manifest',
  'me',
  'new',
  'null',
  'offline',
  'opengraph-image',
  'portfolio',
  'portfolios',
  'pricing',
  'privacy',
  'profile',
  'register',
  'report',
  'reset-password',
  'robots',
  'root',
  'search',
  'settings',
  'signin',
  'signup',
  'sitemap',
  'static',
  'support',
  'system',
  'terms',
  'undefined',
  'uploads',
  'user',
  'users',
  'www',
]);

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase();
}

/** Why `value` cannot be a username, or null when it can (availability is checked separately). */
export function usernameProblem(value: unknown): string | null {
  if (typeof value !== 'string' || !value) return 'Choose a username';
  if (value.length < USERNAME_MIN) return `Use at least ${USERNAME_MIN} characters`;
  if (value.length > USERNAME_MAX) return `Use ${USERNAME_MAX} characters or fewer`;
  if (!PATTERN.test(value)) {
    return 'Use lowercase letters, numbers and hyphens, starting and ending with a letter or number';
  }
  if (value.includes('--')) return "Don't use two hyphens in a row";
  if (RESERVED.has(value)) return 'That username is reserved. Please choose another';
  return null;
}

/** True when `value` could be someone's portfolio address, so other paths 404 without a lookup. */
export function isUsername(value: string): boolean {
  return usernameProblem(value) === null;
}
