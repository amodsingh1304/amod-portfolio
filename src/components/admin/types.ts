import type { ResumeFillState } from '@/components/admin/useResumeFill';
import type { DocumentRef, PortfolioContent } from '@/lib/content/schema';
import type { UploadKind } from '@/lib/uploads';

export type ContentUpdater = (recipe: (content: PortfolioContent) => PortfolioContent) => void;

export type EditorProps = {
  content: PortfolioContent;
  update: ContentUpdater;
  /** Uploads a file and returns its reference, or null if it failed (the dashboard shows the error). */
  upload: (kind: UploadKind, file: File) => Promise<DocumentRef | null>;
  uploadsEnabled: boolean;
  /** Filling the portfolio from a resume, or null if no AI service is set up for it. */
  resumeFill: ResumeFillState | null;
};

type Identified = { id: string };

export function patchItem<T extends Identified>(items: T[], id: string, patch: Partial<T>): T[] {
  return items.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

export function removeItem<T extends Identified>(items: T[], id: string): T[] {
  return items.filter((item) => item.id !== id);
}

export function moveItem<T extends Identified>(items: T[], id: string, offset: -1 | 1): T[] {
  const from = items.findIndex((item) => item.id === id);
  const to = from + offset;
  if (from < 0 || to < 0 || to >= items.length) return items;
  const next = [...items];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/** Move/remove handlers for the item at `index`, or undefined where the action does not apply. */
export function itemActions<T extends Identified>(
  items: T[],
  index: number,
  apply: (next: T[]) => void,
  { minItems = 0 } = {},
) {
  const { id } = items[index];
  return {
    onMoveUp: index > 0 ? () => apply(moveItem(items, id, -1)) : undefined,
    onMoveDown: index < items.length - 1 ? () => apply(moveItem(items, id, 1)) : undefined,
    onRemove: items.length > minItems ? () => apply(removeItem(items, id)) : undefined,
  };
}
