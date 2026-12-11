import type { FileType } from '@/lib/fileType';

const MB = 1024 * 1024;

/** What each kind of upload accepts. Vercel rejects request bodies over 4.5 MB, so files stay below that. */
export const UPLOAD_RULES = {
  resume: { bucket: 'resume', maxBytes: 4 * MB, types: ['pdf'], accept: 'application/pdf,.pdf' },
  project: { bucket: 'project-docs', maxBytes: 4 * MB, types: ['pdf'], accept: 'application/pdf,.pdf' },
  image: {
    bucket: 'images',
    maxBytes: 2 * MB,
    types: ['png', 'jpeg', 'webp'],
    accept: 'image/png,image/jpeg,image/webp',
  },
} as const satisfies Record<
  string,
  { bucket: string; maxBytes: number; types: readonly FileType[]; accept: string }
>;

export type UploadKind = keyof typeof UPLOAD_RULES;

export function isUploadKind(value: unknown): value is UploadKind {
  return typeof value === 'string' && Object.hasOwn(UPLOAD_RULES, value);
}

export function formatBytes(bytes: number): string {
  return `${Math.round(bytes / MB)} MB`;
}
