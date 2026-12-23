'use client';

import { useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react';
import type { SectionKind } from '@/lib/content/schema';
import { display } from '@/lib/fonts';

export type Profession = { label: string; sections: { kind: SectionKind; title: string }[] };

const EVERY_MS = 3600;
const REDUCED = '(prefers-reduced-motion: reduce)';

function subscribe(onChange: () => void) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

const line = 'h-2 rounded-full bg-stone-950/25';

/** Stands in for what a section holds: tags, dated entries, or cards. */
function Shape({ kind }: { kind: SectionKind }) {
  if (kind === 'skills') {
    return (
      <div className="flex flex-wrap gap-1.5">
        {['w-16', 'w-24', 'w-12', 'w-20'].map((width) => (
          <span key={width} className={`h-5 rounded-full bg-stone-950/80 ${width}`} />
        ))}
      </div>
    );
  }
  if (kind === 'experience' || kind === 'education' || kind === 'details') {
    return (
      <div className="space-y-2.5 border-l-2 border-stone-950/70 pl-3">
        <div className={`${line} w-4/5`} />
        <div className={`${line} w-3/5`} />
      </div>
    );
  }
  return (
    <div className="grid grid-cols-3 gap-2">
      {[0, 1, 2].map((card) => (
        <span key={card} className="h-11 rounded-lg bg-stone-950/15 ring-1 ring-inset ring-stone-950/20" />
      ))}
    </div>
  );
}

function Sheet({ profession, leaving }: { profession: Profession; leaving: boolean }) {
  return (
    <div className={`live-sheet ${leaving ? 'live-sheet-leave' : ''}`}>
      <div className="flex items-center gap-4">
        <svg viewBox="0 0 56 56" className="h-14 w-14 shrink-0 rounded-full bg-stone-950">
          <circle cx="28" cy="22" r="9" fill="#f59e0b" />
          <path d="M9 56a19 19 0 0 1 38 0z" fill="#f59e0b" />
        </svg>
        <div className="min-w-0 flex-1">
          <p className={`${display.className} text-3xl font-bold leading-tight tracking-tight sm:text-4xl`}>
            {profession.label}
          </p>
          <div className={`${line} mt-2 w-2/3`} />
        </div>
      </div>
      {profession.sections.slice(0, 3).map(({ kind, title }, index) => (
        <div key={title} className="live-block" style={{ '--i': index } as CSSProperties}>
          <p className="mb-2.5 font-semibold">{title}</p>
          <Shape kind={kind} />
        </div>
      ))}
    </div>
  );
}

/** The logo's two pages, brought to life: a portfolio that rearranges itself for each profession. */
export default function LivePortfolio({ professions }: { professions: Profession[] }) {
  // `step` counts every change, so the page that is leaving can be shown under the new one.
  const [{ step, index, previous }, setView] = useState({ step: 0, index: 0, previous: -1 });
  const [paused, setPaused] = useState(false);
  const reduced = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
  const playing = !paused && !reduced;

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setView((view) => ({
        step: view.step + 1,
        index: (view.index + 1) % professions.length,
        previous: view.index,
      }));
    }, EVERY_MS);
    return () => clearInterval(timer);
  }, [playing, professions.length]);

  function choose(next: number) {
    setPaused(true);
    if (next !== index) setView({ step: step + 1, index: next, previous: index });
  }

  const current = professions[index];

  return (
    <div className="live-portfolio mx-auto w-full max-w-[25rem]">
      <div aria-hidden="true" className="live-stack">
        <div className="live-back" />
        {previous >= 0 && <Sheet key={step - 1} profession={professions[previous]} leaving />}
        <Sheet key={step} profession={current} leaving={false} />
      </div>
      <div className="mt-5 flex items-center justify-between">
        <div role="group" aria-label="Show a portfolio for" className="-ml-2 flex flex-wrap">
          {professions.map(({ label }, option) => (
            <button
              key={label}
              type="button"
              aria-pressed={option === index}
              onClick={() => choose(option)}
              className="rounded-full px-2 py-2 text-xs font-medium text-stone-400 transition-colors hover:text-white aria-pressed:text-amber-400 sm:text-sm"
            >
              {label}
            </button>
          ))}
        </div>
        {!reduced && (
          <button
            type="button"
            onClick={() => setPaused(!paused)}
            aria-label={paused ? 'Play animation' : 'Pause animation'}
            className="-mr-2 rounded-full p-2 text-stone-400 transition-colors hover:text-white"
          >
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className="h-4 w-4">
              <path d={paused ? 'M4 2.5v11l9-5.5z' : 'M4 3h3v10H4zM9 3h3v10H9z'} />
            </svg>
          </button>
        )}
      </div>
      <p aria-live="polite" className="sr-only">
        {playing ? '' : `${current.label}: ${current.sections.map(({ title }) => title).join(', ')}`}
      </p>
    </div>
  );
}
