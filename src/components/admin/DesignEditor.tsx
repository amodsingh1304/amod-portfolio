'use client';

import type { ReactNode } from 'react';
import { SectionTitle } from '@/components/admin/fields';
import type { EditorProps } from '@/components/admin/types';
import { DESIGNS, DESIGN_IDS, type Design } from '@/lib/content/designs';
import { THEMES, THEME_IDS, type Theme } from '@/lib/content/themes';

const bar = 'block rounded-full bg-white/20';
const accentBar = 'block rounded-full bg-gradient-to-r from-amber-500 to-orange-500';
const cover = 'block bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500';
const photo = 'block shrink-0 rounded-full border-2 border-canvas bg-amber-300';

const cards = (
  <span className="grid grid-cols-3 gap-2">
    <span className="h-7 rounded-md border border-white/10 bg-surface" />
    <span className="h-7 rounded-md border border-white/10 bg-surface" />
    <span className="h-7 rounded-md bg-amber-500" />
  </span>
);

/** What each design looks like, very small. */
const PICTURES: Record<Design, ReactNode> = {
  classic: (
    <span className="block h-32">
      <span className="flex items-center gap-1.5 border-b border-amber-500/60 px-3 py-2">
        <span className="h-3 w-3 rounded-full bg-amber-500" />
        <span className={`${bar} h-1.5 w-8`} />
        <span className={`${bar} ml-auto h-1.5 w-12`} />
      </span>
      <span className="block px-3 pt-3">
        <span className={`${accentBar} h-2.5 w-3/5`} />
        <span className={`${bar} mt-2.5 h-1.5 w-full`} />
        <span className={`${bar} mb-3 mt-1.5 h-1.5 w-4/5`} />
        {cards}
      </span>
    </span>
  ),
  side: (
    <span className="flex h-32">
      <span className="w-1/3 border-r border-white/10 bg-surface-deep">
        <span className={`${cover} h-7`} />
        <span className={`${photo} mx-auto -mt-4 h-8 w-8`} />
        <span className={`${accentBar} mx-auto mt-2 h-1.5 w-3/5`} />
        <span className={`${bar} mx-auto mt-3 h-1 w-3/5`} />
        <span className={`${bar} mx-auto mt-1.5 h-1 w-3/5`} />
        <span className={`${bar} mx-auto mt-1.5 h-1 w-3/5`} />
      </span>
      <span className="flex-1 px-3 pt-4">
        <span className={`${accentBar} h-2 w-2/5`} />
        <span className={`${bar} mt-2.5 h-1.5 w-full`} />
        <span className={`${bar} mb-4 mt-1.5 h-1.5 w-4/5`} />
        {cards}
      </span>
    </span>
  ),
  spotlight: (
    <span className="block h-32">
      <span className={`${cover} h-9`} />
      <span className={`${photo} mx-auto -mt-5 h-10 w-10`} />
      <span className={`${accentBar} mx-auto mt-1.5 h-2 w-2/5`} />
      <span className={`${bar} mx-auto mb-2 mt-1.5 h-1 w-3/5`} />
      <span className="block px-3">{cards}</span>
    </span>
  ),
};

type ChoiceProps = {
  name: string;
  value: string;
  label: string;
  hint?: string;
  /** The colours of the picture. */
  theme: Theme;
  checked: boolean;
  onChoose: () => void;
  children: ReactNode;
};

/** A radio button with a small picture of a page above it. */
function Choice({ name, value, label, hint, theme, checked, onChoose, children }: ChoiceProps) {
  const id = `${name}-${value}`;
  return (
    <label className="cursor-pointer rounded-2xl border border-slate-700 bg-surface p-3 shadow-md shadow-shade/10 transition focus-within:ring-2 focus-within:ring-amber-500/60 hover:border-slate-500 has-[:checked]:border-amber-500 has-[:checked]:ring-2 has-[:checked]:ring-amber-500/40">
      <span data-theme={theme} aria-hidden="true" className="block overflow-hidden rounded-xl">
        {children}
      </span>
      <span className="mt-3 flex items-center gap-3 px-1 font-medium text-slate-100">
        <input
          type="radio"
          name={name}
          value={value}
          checked={checked}
          onChange={onChoose}
          aria-labelledby={id}
          aria-describedby={hint && `${id}-hint`}
          className="h-4 w-4 shrink-0 accent-amber-500"
        />
        <span id={id}>{label}</span>
      </span>
      {hint && (
        <span id={`${id}-hint`} className="mt-1 block px-1 text-sm text-slate-400">
          {hint}
        </span>
      )}
    </label>
  );
}

/** How the portfolio looks: the arrangement of the page, and its colours. */
export default function DesignEditor({ content, update }: EditorProps) {
  return (
    <div>
      <SectionTitle>Design</SectionTitle>
      <p className="mb-6 mt-2 text-slate-400">
        Choose how visitors see your page. Your content stays the same.
      </p>
      <fieldset>
        <legend className="mb-3 text-lg font-semibold text-slate-100">Page design</legend>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {DESIGN_IDS.map((id) => (
            <Choice
              key={id}
              name="design"
              value={id}
              {...DESIGNS[id]}
              theme={content.theme}
              checked={content.design === id}
              onChoose={() => update((c) => ({ ...c, design: id }))}
            >
              {PICTURES[id]}
            </Choice>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-8">
        <legend className="mb-3 text-lg font-semibold text-slate-100">Colours</legend>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {THEME_IDS.map((id) => (
            <Choice
              key={id}
              name="theme"
              value={id}
              label={THEMES[id].label}
              theme={id}
              checked={content.theme === id}
              onChoose={() => update((c) => ({ ...c, theme: id }))}
            >
              <span className="block p-4">
                <span className={`${accentBar} h-2.5 w-3/5`} />
                <span className={`${bar} mt-3 h-1.5 w-full`} />
                <span className={`${bar} mb-4 mt-1.5 h-1.5 w-4/5`} />
                {cards}
              </span>
            </Choice>
          ))}
        </div>
      </fieldset>
      <p className="mt-5 text-sm text-slate-400">
        Click Save changes, then open Preview at the top to see your whole portfolio.
      </p>
    </div>
  );
}
