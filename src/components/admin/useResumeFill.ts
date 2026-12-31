'use client';

import { useState } from 'react';
import { readResumeRequest } from '@/components/admin/api';
import type { ContentUpdater, EditorProps } from '@/components/admin/types';
import {
  addSuggestions,
  startsTicked,
  suggestionsFor,
  type ResumeDetails,
  type Suggestion,
} from '@/lib/content/resumeImport';
import type { PortfolioContent } from '@/lib/content/schema';

type Options = {
  content: PortfolioContent;
  update: ContentUpdater;
  upload: EditorProps['upload'];
  onError: (error: unknown) => void;
};

/**
 * Reading a resume and choosing what to add from it. The dashboard keeps this, so that it goes on
 * when another tab is opened.
 */
export function useResumeFill({ content, update, upload, onError }: Options) {
  const [reading, setReading] = useState(false);
  const [found, setFound] = useState<{ details: ResumeDetails; shortened: boolean } | null>(null);
  /** The suggestions whose tick the owner changed. */
  const [changed, setChanged] = useState<ReadonlySet<string>>(new Set());
  const [added, setAdded] = useState(false);

  const groups = found ? suggestionsFor(content, found.details) : [];
  const isTicked = (suggestion: Suggestion) => startsTicked(suggestion) !== changed.has(suggestion.id);
  const chosen = groups.flatMap((group) => group.suggestions.filter(isTicked)).map(({ id }) => id);

  function close() {
    setFound(null);
    setChanged(new Set());
  }

  /** Reads the resume that is already uploaded, or uploads this one first. */
  async function read(file?: File) {
    setReading(true);
    setAdded(false);
    close();
    try {
      let { url } = content.resume;
      if (file) {
        const uploaded = await upload('resume', file);
        if (!uploaded) return;
        update((latest) => ({ ...latest, resume: uploaded }));
        url = uploaded.url;
      }
      setFound(await readResumeRequest(url));
    } catch (error) {
      onError(error);
    } finally {
      setReading(false);
    }
  }

  function add() {
    if (!found) return;
    const ids = new Set(chosen);
    update((latest) => addSuggestions(latest, found.details, ids));
    close();
    setAdded(true);
  }

  function toggle(id: string) {
    setChanged((latest) => {
      const next = new Set(latest);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  return {
    reading,
    /** Waiting for the owner to choose. */
    reviewing: groups.length > 0,
    /** Read, but the portfolio already has all of it. */
    nothingNew: found !== null && groups.length === 0,
    added,
    shortened: found?.shortened ?? false,
    groups,
    isTicked,
    chosenCount: chosen.length,
    read,
    add,
    toggle,
    close,
  };
}

export type ResumeFillState = ReturnType<typeof useResumeFill>;
