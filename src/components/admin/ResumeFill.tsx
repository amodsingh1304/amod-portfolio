'use client';

import { useEffect, useRef } from 'react';
import { Panel } from '@/components/admin/fields';
import type { ResumeFillState } from '@/components/admin/useResumeFill';
import type { Suggestion } from '@/lib/content/resumeImport';

const mainButton =
  'gloss rounded-full px-6 py-2.5 font-semibold text-pure transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50';

/** In the Resume tab: reads the uploaded resume, then shows what was found so the owner can choose. */
export default function ResumeFill({ fill, hasResume }: { fill: ResumeFillState; hasResume: boolean }) {
  const { reading, reviewing } = fill;
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The review takes the place of the button, so keyboard and screen reader users are taken to it.
  useEffect(() => {
    if (reviewing) headingRef.current?.focus();
  }, [reviewing]);

  if (!reviewing) {
    const message = reading
      ? 'This can take up to a minute.'
      : fill.added
        ? 'Added. Look through your tabs, then click Save changes.'
        : fill.nothingNew
          ? 'Everything in this resume is already in your portfolio.'
          : hasResume
            ? ''
            : 'Upload your resume above first.';
    return (
      <Panel title="Fill my portfolio from this resume">
        <p className="max-w-2xl text-slate-300">
          AI reads your resume and sorts it into your sections. You choose what to add, and nothing is saved
          until you click Save changes.
        </p>
        <button
          type="button"
          onClick={() => fill.read()}
          disabled={!hasResume || reading}
          className={`mt-5 ${mainButton}`}
        >
          {reading ? 'Reading your resume…' : 'Read my resume'}
        </button>
        <p role="status" className="mt-3 text-sm text-slate-300 empty:hidden">
          {message}
        </p>
        <p className="mt-3 max-w-2xl text-xs text-slate-400">
          The text of your resume is sent to an outside AI service. We take out email addresses and phone
          numbers we find first.{' '}
          <a href="/privacy" target="_blank" rel="noopener noreferrer" className="text-amber-400 underline">
            Privacy
          </a>
        </p>
      </Panel>
    );
  }

  return (
    <Panel>
      <h3 ref={headingRef} tabIndex={-1} className="text-lg font-semibold text-slate-100 outline-none">
        Choose what to add
      </h3>
      <p className="mt-1 max-w-2xl text-sm text-slate-300">
        AI can make mistakes, so check each detail. You can change anything afterwards.
        {fill.shortened && ' Your resume is long, so only its first part was read.'}
      </p>
      <div className="mt-6 space-y-6">
        {fill.groups.map((group) => (
          <fieldset key={group.title}>
            <legend className="mb-2 font-semibold text-slate-100">{group.title}</legend>
            <ul className="space-y-2">
              {group.suggestions.map((suggestion) => (
                <SuggestionRow
                  key={suggestion.id}
                  suggestion={suggestion}
                  checked={fill.isTicked(suggestion)}
                  onToggle={() => fill.toggle(suggestion.id)}
                />
              ))}
            </ul>
          </fieldset>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <button type="button" onClick={fill.add} disabled={fill.chosenCount === 0} className={mainButton}>
          Add {fill.chosenCount} {fill.chosenCount === 1 ? 'detail' : 'details'}
        </button>
        <button
          type="button"
          onClick={fill.close}
          className="rounded-full px-4 py-2.5 font-medium text-slate-300 transition-colors hover:bg-white/10"
        >
          Cancel
        </button>
      </div>
    </Panel>
  );
}

function SuggestionRow({
  suggestion: { id, title, lines, replaces, repeated },
  checked,
  onToggle,
}: {
  suggestion: Suggestion;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <li className="flex gap-3 rounded-xl border border-white/10 bg-surface-deep p-4">
      <input
        id={`add-${id}`}
        type="checkbox"
        checked={checked}
        onChange={onToggle}
        aria-describedby={`add-${id}-text`}
        className="mt-1 h-4 w-4 shrink-0 accent-amber-500"
      />
      <div className="min-w-0 flex-1 break-words">
        <label htmlFor={`add-${id}`} className="block cursor-pointer font-medium text-slate-100">
          {title}
        </label>
        <div id={`add-${id}-text`} className="text-sm text-slate-300">
          {lines.map((line, index) => (
            <p key={index} className="mt-1 whitespace-pre-line">
              {line}
            </p>
          ))}
          {replaces && (
            <p className="mt-2 text-amber-300">
              Replaces: <span className="line-clamp-2">{replaces}</span>
            </p>
          )}
          {repeated && <p className="mt-2 text-amber-300">You already have this.</p>}
        </div>
      </div>
    </li>
  );
}
