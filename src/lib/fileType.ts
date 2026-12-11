export type FileType = 'pdf' | 'png' | 'jpeg' | 'webp';

export const MIME_TYPES: Record<FileType, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
};

/** Detects the file type from its first bytes, ignoring the name and the type the browser claims. */
export function detectFileType(bytes: Uint8Array): FileType | null {
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));

  if (ascii(0, 5) === '%PDF-') return 'pdf';
  if (bytes[0] === 0x89 && ascii(1, 4) === 'PNG') return 'png';
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
  return null;
}

/** Keeps a display-safe file name: no paths, no unusual characters, at most 100 characters. */
export function cleanFileName(name: string, fallback: string): string {
  const base = name.split(/[\\/]/).pop() ?? '';
  const cleaned = base.replace(/[^\w .()-]+/g, '_').trim();
  return cleaned.slice(-100) || fallback;
}
