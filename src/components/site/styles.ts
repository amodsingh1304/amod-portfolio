// Shared class names and accent palettes for the public site, so colours stay consistent.

/** Background tint and text colour pairs, cycled through cards and icons. */
export const ACCENTS = [
  { bg: 'bg-amber-500/10', text: 'text-amber-400', underline: 'bg-amber-500', hover: 'hover:text-amber-400' },
  {
    bg: 'bg-orange-500/10',
    text: 'text-orange-400',
    underline: 'bg-orange-500',
    hover: 'hover:text-orange-400',
  },
  { bg: 'bg-rose-500/10', text: 'text-rose-400', underline: 'bg-rose-500', hover: 'hover:text-rose-400' },
  {
    bg: 'bg-violet-500/10',
    text: 'text-violet-400',
    underline: 'bg-violet-500',
    hover: 'hover:text-violet-400',
  },
] as const;

export const accentAt = (index: number) => ACCENTS[index % ACCENTS.length];

export const outlineButton =
  'rounded-full border border-amber-500/50 px-4 py-1.5 text-sm font-medium text-amber-300 transition hover:border-amber-400 hover:text-white';

export const gradientButton =
  'btn-shine btn-gradient rounded-full px-4 py-1.5 text-sm font-medium text-white transition hover:brightness-110';

export const tag =
  'rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs text-slate-300 transition-colors group-hover:border-amber-500/40 group-hover:text-amber-300';

export const sectionClass = 'border-t border-slate-800 py-20 md:py-28';

export const sectionHeading = 'heading-accent mb-8 text-3xl font-bold md:text-4xl';
