import 'server-only';
import { randomUUID } from 'node:crypto';
import { getSupabase } from '@/lib/supabase';
import { MIME_TYPES, type FileType } from '@/lib/fileType';
import { UPLOAD_RULES, type UploadKind } from '@/lib/uploads';

const EXTENSIONS: Record<FileType, string> = { pdf: 'pdf', png: 'png', jpeg: 'jpg', webp: 'webp' };
const readyBuckets = new Set<string>();

async function ensureBucket(kind: UploadKind): Promise<void> {
  const supabase = getSupabase();
  const { bucket, maxBytes, types } = UPLOAD_RULES[kind];
  if (!supabase || readyBuckets.has(bucket)) return;

  const { error: missing } = await supabase.storage.getBucket(bucket);
  if (missing) {
    const { error } = await supabase.storage.createBucket(bucket, {
      public: true,
      fileSizeLimit: maxBytes,
      allowedMimeTypes: types.map((type) => MIME_TYPES[type]),
    });
    if (error && !/already exists/i.test(error.message)) throw error;
  }
  readyBuckets.add(bucket);
}

/** Stores a validated file in its public bucket and returns its public URL. */
export async function uploadFile(kind: UploadKind, bytes: Uint8Array, type: FileType): Promise<string> {
  const supabase = getSupabase();
  if (!supabase) throw new Error('Supabase is not configured');

  await ensureBucket(kind);
  const { bucket } = UPLOAD_RULES[kind];
  const path = `${Date.now()}-${randomUUID()}.${EXTENSIONS[type]}`;

  const { error } = await supabase.storage.from(bucket).upload(path, bytes, {
    contentType: MIME_TYPES[type],
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) throw error;

  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

/** Maps a public URL back to its bucket and object path, if it is one of ours. */
function locate(url: string): { bucket: string; path: string } | null {
  const base = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  if (!base) return null;

  for (const { bucket } of Object.values(UPLOAD_RULES)) {
    const prefix = `${base}/storage/v1/object/public/${bucket}/`;
    if (url.startsWith(prefix)) {
      const path = decodeURIComponent(url.slice(prefix.length).split('?')[0]);
      return path && !path.includes('..') ? { bucket, path } : null;
    }
  }
  return null;
}

/**
 * Deletes the given files from Supabase Storage. Only files that were
 * referenced before a save and are no longer referenced are passed in, so a
 * file uploaded in another tab, or not yet saved, is never removed.
 */
export async function deleteFiles(urls: string[]): Promise<void> {
  const supabase = getSupabase();
  if (!supabase || urls.length === 0) return;

  const byBucket = new Map<string, string[]>();
  for (const url of urls) {
    const location = locate(url);
    if (location) byBucket.set(location.bucket, [...(byBucket.get(location.bucket) ?? []), location.path]);
  }

  await Promise.all(
    [...byBucket].map(async ([bucket, paths]) => {
      const { error } = await supabase.storage.from(bucket).remove(paths);
      if (error) console.error(`Could not delete replaced files from "${bucket}":`, error.message);
    }),
  );
}
