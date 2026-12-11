import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/app/**/*.{ts,tsx}', './src/components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        // Page chrome (header, menus, dialogs).
        canvas: '#12090C',
        // Cards and inputs.
        surface: {
          DEFAULT: '#111B2E',
          hover: '#16233A',
          deep: '#0D1526',
          warm: '#1A1015',
        },
      },
      boxShadow: {
        glow: '0 0 18px -6px rgba(249, 115, 22, 0.18)',
        'glow-strong': '0 0 35px -3px rgba(249, 115, 22, 0.35)',
        'glow-form': '0 0 30px -10px rgba(249, 115, 22, 0.25)',
        'glow-button': '0 0 25px -5px rgba(249, 115, 22, 0.5)',
      },
    },
  },
  plugins: [],
};

export default config;
