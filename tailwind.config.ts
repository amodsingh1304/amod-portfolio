import type { Config } from 'tailwindcss';
import palette from 'tailwindcss/colors';
import plugin from 'tailwindcss/plugin';
import { ACCENT_NAMES, THEMES, THEME_IDS, type Theme } from './src/lib/content/themes';

type Shades = Record<string, string>;
const shadesOf = (name: string) => (palette as unknown as Record<string, Shades>)[name];

/** '#f59e0b' → '245 158 11', the form Tailwind's opacity modifiers need. */
const channels = (hex: string) =>
  [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16)).join(' ');

const themed = (variable: string) => `rgb(var(--${variable}) / <alpha-value>)`;

/** The accent colours point at variables, so one `data-theme` recolours everything inside it. */
const accents = Object.fromEntries(
  ACCENT_NAMES.map((name) => [
    name,
    Object.fromEntries(Object.keys(shadesOf(name)).map((shade) => [shade, themed(`${name}-${shade}`)])),
  ]),
);

function variablesOf(theme: Theme): Record<string, string> {
  const { accents: names, canvas, surface } = THEMES[theme];
  return {
    ...Object.fromEntries(
      ACCENT_NAMES.flatMap((name, index) =>
        Object.entries(shadesOf(names[index])).map(([shade, hex]) => [`--${name}-${shade}`, channels(hex)]),
      ),
    ),
    '--canvas': channels(canvas),
    '--surface': channels(surface[0]),
    '--surface-hover': channels(surface[1]),
    '--surface-deep': channels(surface[2]),
    '--surface-warm': channels(theme === 'sunset' ? '#1a1015' : THEMES[theme].page[1]),
  };
}

const config: Config = {
  darkMode: 'class',
  content: ['./src/app/**/*.{ts,tsx}', './src/components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ...accents,
        background: 'var(--background)',
        foreground: 'var(--foreground)',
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
      addBase({ ':root': variablesOf('sunset') });
      for (const id of THEME_IDS.filter((theme) => theme !== 'sunset')) {
        const { page } = THEMES[id];
        addBase({
          [`[data-theme='${id}']`]: {
            ...variablesOf(id),
            // Set again here: a variable made from others is worked out where it is declared.
            '--primary': 'rgb(var(--amber-500))',
            '--accent-orange': 'rgb(var(--orange-500))',
            '--accent-pink': 'rgb(var(--rose-500))',
            background: `linear-gradient(135deg, ${page[0]} 0%, ${page[1]} 60%, ${page[2]} 100%)`,
          },
        });
      }
    }),
  ],
};

export default config;
