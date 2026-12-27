import type { Config } from 'tailwindcss';
import palette from 'tailwindcss/colors';
import plugin from 'tailwindcss/plugin';
import { ACCENT_NAMES, SITE_THEME, THEMES, THEME_IDS, type Theme } from './src/lib/content/themes';

type Shades = Record<string, string>;
const shadesOf = (name: string) => (palette as unknown as Record<string, Shades>)[name];

/** '#f59e0b' → '245 158 11', the form Tailwind's opacity modifiers need. */
const channels = (hex: string) =>
  [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16)).join(' ');

const themed = (variable: string) => `rgb(var(--${variable}) / <alpha-value>)`;

/** Greys and message colours. Like the accents, they point at variables that each theme sets. */
const NEUTRALS = ['slate', 'stone', 'red', 'emerald', 'sky'] as const;

/** One `data-theme` recolours everything inside it. */
const scales = Object.fromEntries(
  [...ACCENT_NAMES, ...NEUTRALS].map((name) => [
    name,
    Object.fromEntries(Object.keys(shadesOf(name)).map((shade) => [shade, themed(`${name}-${shade}`)])),
  ]),
);

/** Pages are written for a dark background. On a light one, light shades become dark and the reverse. */
const LIGHT_SHADES: Record<string, string> = {
  50: '950',
  100: '900',
  200: '800',
  300: '700',
  400: '600',
  500: '600',
  600: '400',
  700: '300',
  800: '200',
  900: '100',
  950: '50',
};
/** Cool greys and blues sit better on a blue-white page. */
const LIGHT_NEUTRALS: Record<string, string> = { stone: 'slate', sky: 'blue' };

function scale(name: string, from: string, light?: boolean): [string, string][] {
  const shades = shadesOf(from);
  return Object.keys(shades).map((shade) => [
    `--${name}-${shade}`,
    channels(shades[light ? LIGHT_SHADES[shade] : shade]),
  ]);
}

function variablesOf(theme: Theme): Record<string, string> {
  const { accents, canvas, surface, page, swatch, light } = THEMES[theme];
  return {
    ...Object.fromEntries([
      ...ACCENT_NAMES.flatMap((name, index) => scale(name, accents[index], light)),
      ...NEUTRALS.flatMap((name) => scale(name, (light && LIGHT_NEUTRALS[name]) || name, light)),
    ]),
    // Hints in empty fields stay paler than what people type.
    ...(light && { '--slate-500': channels(shadesOf('slate')['500']) }),
    ...(light && { '--amber-500': channels(swatch[0]), '--amber-400': channels(swatch[2]) }),
    '--white': light ? '16 29 66' : '255 255 255',
    '--shade': light ? '96 116 176' : '0 0 0',
    '--on-accent': light ? '255 255 255' : '20 10 14',
    '--canvas': channels(canvas),
    '--surface': channels(surface[0]),
    '--surface-hover': channels(surface[1]),
    '--surface-deep': channels(surface[2]),
    '--surface-warm': channels(theme === 'sunset' ? '#1a1015' : page[1]),
    // Set for each theme: a variable made from others is worked out where it is declared.
    '--primary': 'rgb(var(--amber-500))',
    '--accent-orange': 'rgb(var(--orange-500))',
    '--accent-pink': theme === 'sunset' ? '#ec4899' : 'rgb(var(--rose-500))',
    '--ink': light ? '#101d42' : '#f1f5f9',
    '--page': `linear-gradient(135deg, ${page[0]} 0%, ${page[1]} 65%, ${page[2]} 100%)`,
    'color-scheme': light ? 'light' : 'dark',
  };
}

const config: Config = {
  darkMode: 'class',
  content: ['./src/app/**/*.{ts,tsx}', './src/components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ...scales,
        // Text, lines and tints: white on dark themes, navy on light ones.
        white: themed('white'),
        // White whatever the theme, for text on gradients and photos.
        pure: '#ffffff',
        // Text on a plain accent colour.
        'on-accent': themed('on-accent'),
        shade: themed('shade'),
        // Page chrome (header, menus, dialogs).
        canvas: themed('canvas'),
        // Cards and inputs.
        surface: {
          DEFAULT: themed('surface'),
          hover: themed('surface-hover'),
          deep: themed('surface-deep'),
          warm: themed('surface-warm'),
        },
      },
      boxShadow: {
        glow: '0 0 18px -6px rgb(var(--orange-500) / 0.18)',
        'glow-strong': '0 0 35px -3px rgb(var(--orange-500) / 0.35)',
        'glow-form': '0 0 30px -10px rgb(var(--orange-500) / 0.25)',
        'glow-button': '0 0 25px -5px rgb(var(--orange-500) / 0.5)',
      },
    },
  },
  plugins: [
    plugin(({ addBase }) => {
      addBase({ ':root': variablesOf(SITE_THEME) });
      for (const id of THEME_IDS) {
        // `data-page` marks the theme of the whole page, so the area around it and the scrollbar follow.
        addBase({ [`[data-theme='${id}'], :root:has([data-page][data-theme='${id}'])`]: variablesOf(id) });
      }
    }),
  ],
};

export default config;
