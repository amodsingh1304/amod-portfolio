'use client';

import { SectionTitle } from '@/components/admin/fields';
import type { EditorProps } from '@/components/admin/types';
import { THEMES, THEME_IDS } from '@/lib/content/themes';

/** The portfolio's colours. Each choice is a small picture of a page in that theme. */
export default function DesignEditor({ content, update }: EditorProps) {
  return (
    <fieldset>
      <SectionTitle>Design</SectionTitle>
      <legend className="sr-only">Colour theme</legend>
      <p className="mb-6 text-slate-400">Choose the colours visitors see. Your content stays the same.</p>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {THEME_IDS.map((id) => (
          <label
            key={id}
            className="cursor-pointer rounded-2xl border border-slate-700 bg-surface p-3 transition focus-within:ring-2 focus-within:ring-amber-500/60 hover:border-slate-500 has-[:checked]:border-amber-500"
          >
            <span
              data-theme={id}
              aria-hidden="true"
              className="block rounded-xl p-4"
              style={{ background: `linear-gradient(135deg, ${THEMES[id].page.join(', ')})` }}
            >
              <span className="block h-2.5 w-3/5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500" />
              <span className="mt-3 block h-1.5 w-full rounded-full bg-white/20" />
              <span className="mt-1.5 block h-1.5 w-4/5 rounded-full bg-white/20" />
              <span className="mt-4 grid grid-cols-3 gap-2">
                <span className="h-8 rounded-md border border-white/10 bg-surface" />
                <span className="h-8 rounded-md border border-white/10 bg-surface" />
                <span className="h-8 rounded-md bg-amber-500" />
              </span>
            </span>
            <span className="mt-3 flex items-center gap-3 px-1 font-medium text-slate-100">
              <input
                type="radio"
                name="theme"
                value={id}
                checked={content.theme === id}
                onChange={() => update((c) => ({ ...c, theme: id }))}
                className="h-4 w-4 accent-amber-500"
              />
              {THEMES[id].label}
            </span>
          </label>
        ))}
      </div>
      <p className="mt-5 text-sm text-slate-400">
        Click Save changes, then open Preview at the top to see your whole portfolio in these colours.
      </p>
    </fieldset>
  );
}
