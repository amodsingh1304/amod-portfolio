import { parseContent, type PortfolioContent } from '@/lib/content/schema';

// Unsaved edits, kept in this browser so a closed tab, a crash or an ended login loses nothing.
// They never go live by themselves: the owner restores them, then saves.

const PREFIX = 'portfolio-draft:';

export type Draft = {
  content: PortfolioContent;
  /** The portfolio version the edits were made on. */
  version: string;
  savedAt: number;
};

export function writeDraft(username: string, content: PortfolioContent, version: string): void {
  try {
    localStorage.setItem(PREFIX + username, JSON.stringify({ content, version, savedAt: Date.now() }));
  } catch {
    // Storage is full or turned off. The editor still works; there is just no safety copy.
  }
}

export function readDraft(username: string): Draft | null {
  try {
    const stored = JSON.parse(localStorage.getItem(PREFIX + username) ?? 'null') as Partial<Draft> | null;
    if (!stored || typeof stored.version !== 'string' || typeof stored.savedAt !== 'number') return null;
    const parsed = parseContent(stored.content);
    return parsed.success ? { content: parsed.data, version: stored.version, savedAt: stored.savedAt } : null;
  } catch {
    return null;
  }
}

/** For when the account is deleted: nothing of it stays behind in this browser. */
export function clearAllDrafts(): void {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(PREFIX)) localStorage.removeItem(key);
  } catch {
    // Nothing was stored.
  }
}

/** Moves the safety copy along when the portfolio gets a new username, which also makes a new version. */
export function moveDraft(from: string, to: string, fromVersion: string, toVersion: string): void {
  const draft = readDraft(from);
  clearDraft(from);
  if (draft) writeDraft(to, draft.content, draft.version === fromVersion ? toVersion : draft.version);
}

export function clearDraft(username: string): void {
  try {
    localStorage.removeItem(PREFIX + username);
  } catch {
    // Nothing was stored.
  }
}
