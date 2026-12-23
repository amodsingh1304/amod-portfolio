// Colour themes for portfolios. Imported by tailwind.config.ts too, so: plain data, no `@/` imports.

export const THEME_IDS = ['sunset', 'ocean', 'forest', 'twilight', 'graphite', 'daylight'] as const;
export type Theme = (typeof THEME_IDS)[number];

/** The site's own look: the home page, accounts and the dashboard. */
export const SITE_THEME: Theme = 'daylight';

/** The four Tailwind colours the portfolio pages are written with; a theme swaps each for another. */
export const ACCENT_NAMES = ['amber', 'orange', 'rose', 'violet'] as const;

type ThemeSpec = {
  label: string;
  /** Dark text on a light page. Every colour scale is turned around to suit. */
  light?: true;
  /** Tailwind colour names, in the order of ACCENT_NAMES. */
  accents: readonly [string, string, string, string];
  /** Header and menus, cards, cards under the pointer, inputs. */
  canvas: string;
  surface: readonly [base: string, hover: string, deep: string];
  /** The page behind everything, from corner to corner. */
  page: readonly [string, string, string];
  /** The two main accents and the lighter one used for text, for places without CSS (social images). */
  swatch: readonly [string, string, string];
};

export const THEMES: Record<Theme, ThemeSpec> = {
  sunset: {
    label: 'Sunset',
    accents: ['amber', 'orange', 'rose', 'violet'],
    canvas: '#12090c',
    surface: ['#111b2e', '#16233a', '#0d1526'],
    page: ['#0d080b', '#231116', '#120c09'],
    swatch: ['#f59e0b', '#f97316', '#fbbf24'],
  },
  ocean: {
    label: 'Ocean',
    accents: ['sky', 'blue', 'indigo', 'teal'],
    canvas: '#07101c',
    surface: ['#0f1d33', '#15294a', '#0a1526'],
    page: ['#060c16', '#0c1f38', '#07131f'],
    swatch: ['#0ea5e9', '#3b82f6', '#38bdf8'],
  },
  forest: {
    label: 'Forest',
    accents: ['emerald', 'teal', 'lime', 'cyan'],
    canvas: '#07120e',
    surface: ['#10231d', '#173329', '#0b1915'],
    page: ['#060d0a', '#0e261d', '#0a130c'],
    swatch: ['#10b981', '#14b8a6', '#34d399'],
  },
  twilight: {
    label: 'Twilight',
    accents: ['violet', 'purple', 'fuchsia', 'sky'],
    canvas: '#0e0918',
    surface: ['#1c1533', '#281e49', '#140e26'],
    page: ['#0a0713', '#1f1238', '#120a1e'],
    swatch: ['#8b5cf6', '#a855f7', '#a78bfa'],
  },
  graphite: {
    label: 'Graphite',
    accents: ['zinc', 'stone', 'slate', 'neutral'],
    canvas: '#0c0c0d',
    surface: ['#1a1a1c', '#252528', '#121214'],
    page: ['#09090a', '#1b1b1e', '#0e0e0f'],
    swatch: ['#71717a', '#78716c', '#a1a1aa'],
  },
  daylight: {
    label: 'Daylight',
    light: true,
    accents: ['blue', 'blue', 'indigo', 'cyan'],
    canvas: '#ffffff',
    surface: ['#ffffff', '#eef3ff', '#ffffff'],
    page: ['#f5f8ff', '#e8eefe', '#f7f9ff'],
    swatch: ['#2546c8', '#2563eb', '#1d4ed8'],
  },
};
