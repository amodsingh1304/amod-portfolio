import 'server-only';
import { randomUUID } from 'node:crypto';
import { getSupabase } from '@/lib/supabase/admin';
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

/** Each user's files live under a folder named by their user id. */
const folderOf = (userId: string) => `${userId}/`;

/** Most files one user may keep in each bucket: plenty for a portfolio, not a free file host. */
export const MAX_FILES_PER_BUCKET = 40;

/** A file not used by the saved portfolio is removed once it is this old (time to finish editing). */
const UNUSED_FILE_GRACE_MS = 24 * 60 * 60 * 1000;

export class StorageQuotaError extends Error {
  override name = 'StorageQuotaError';
  constructor() {
    super(
      `You have reached the limit of ${MAX_FILES_PER_BUCKET} files of this kind. Remove ones you no longer use, save, then try again.`,
    );
  }
}

/** Names of the files in the user's folder of a bucket. */
async function listFolder(bucket: string, userId: string): Promise<string[]> {
  const supabase = getSupabase();
  if (!supabase) return [];
  const { data, error } = await supabase.storage.from(bucket).list(userId, { limit: 1000 });
  if (error) throw error;
  return data.filter((file) => file.id !== null).map((file) => file.name);
}

/** Stores a validated file in the user's folder of its public bucket and returns its public URL. */
export async function uploadFile(
  kind: UploadKind,
  bytes: Uint8Array,
  type: FileType,
  userId: string,
): Promise<string> {
  const supabase = getSupabase();
  if (!supabase) throw new Error('Supabase is not configured');

  await ensureBucket(kind);
  const { bucket } = UPLOAD_RULES[kind];
  if ((await listFolder(bucket, userId)).length >= MAX_FILES_PER_BUCKET) throw new StorageQuotaError();
  const path = `${folderOf(userId)}${Date.now()}-${randomUUID()}.${EXTENSIONS[type]}`;

  const { error } = await supabase.storage.from(bucket).upload(path, bytes, {
    contentType: MIME_TYPES[type],
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) throw error;

  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

/** Maps a public URL back to its bucket and object path, if it is one of ours. */
function locate(url: string, supabaseUrl: string | undefined): { bucket: string; path: string } | null {
  const base = supabaseUrl?.replace(/\/+$/, '');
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

/** The storage paths among `urls` that are inside `userId`'s own folder, grouped by bucket. */
export function ownedFilesByBucket(
  urls: string[],
  userId: string,
  supabaseUrl: string | undefined,
): Map<string, string[]> {
  const byBucket = new Map<string, string[]>();
  for (const url of urls) {
    const location = locate(url, supabaseUrl);
    if (location && location.path.startsWith(folderOf(userId))) {
      byBucket.set(location.bucket, [...(byBucket.get(location.bucket) ?? []), location.path]);
    }
  }
  return byBucket;
}

/** The bytes of a file the user uploaded, or null if the URL is not one of their own files. */
export async function downloadOwnFile(
  kind: UploadKind,
  url: string,
  userId: string,
): Promise<Uint8Array | null> {
  const supabase = getSupabase();
  const { bucket } = UPLOAD_RULES[kind];
  const path = ownedFilesByBucket([url], userId, process.env.SUPABASE_URL).get(bucket)?.[0];
  if (!supabase || !path) return null;
  const { data, error } = await supabase.storage.from(bucket).download(path);
  if (error) {
    console.error(`Could not read a file from "${bucket}":`, error.message);
    return null;
  }
  return new Uint8Array(await data.arrayBuffer());
}

/**
 * Deletes the given files from Supabase Storage, but only those in `userId`'s own folder: content
 * can point at any URL, so a user must never be able to delete someone else's file by linking it.
 * Only files that were referenced before a save and are no longer referenced are passed in, so a
 * file uploaded in another tab, or not yet saved, is never removed.
 */
export async function deleteFiles(urls: string[], userId: string): Promise<void> {
  const supabase = getSupabase();
  if (!supabase || urls.length === 0) return;

  const byBucket = ownedFilesByBucket(urls, userId, process.env.SUPABASE_URL);

  await Promise.all(
    [...byBucket].map(async ([bucket, paths]) => {
      const { error } = await supabase.storage.from(bucket).remove(paths);
      if (error) console.error(`Could not delete replaced files from "${bucket}":`, error.message);
    }),
  );
}

/**
 * Of a user's file names in one bucket, those to delete: not used by the saved portfolio and older
 * than the grace period. Names start with their upload time (`<ms>-<uuid>.<ext>`); others are kept.
 */
export function staleUnusedFiles(
  names: string[],
  usedPaths: Set<string>,
  userId: string,
  now: number,
): string[] {
  return names
    .filter((name) => {
      const uploadedAt = Number(/^(\d{13})-/.exec(name)?.[1]);
      return Number.isFinite(uploadedAt) && now - uploadedAt > UNUSED_FILE_GRACE_MS;
    })
    .map((name) => `${folderOf(userId)}${name}`)
    .filter((path) => !usedPaths.has(path));
}

/**
 * Removes the user's files that the saved portfolio no longer uses: uploads that were never saved,
 * or that a save in another tab replaced. Best effort; failures are only logged.
 */
export async function pruneUnusedFiles(userId: string, usedUrls: string[]): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;
  const used = ownedFilesByBucket(usedUrls, userId, process.env.SUPABASE_URL);

  await Promise.all(
    Object.values(UPLOAD_RULES).map(async ({ bucket }) => {
      try {
        const stale = staleUnusedFiles(
          await listFolder(bucket, userId),
          new Set(used.get(bucket)),
          userId,
          Date.now(),
        );
        if (stale.length) {
          const { error } = await supabase.storage.from(bucket).remove(stale);
          if (error) throw error;
        }
      } catch (error) {
        console.error(`Could not tidy unused files in "${bucket}":`, error);
      }
    }),
  );
}

/** Deletes every file in the user's folders, for account deletion. */
export async function deleteUserFiles(userId: string): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  await Promise.all(
    Object.values(UPLOAD_RULES).map(async ({ bucket }) => {
      for (;;) {
        const { data, error } = await supabase.storage.from(bucket).list(userId, { limit: 100 });
        if (error || !data?.length) return;
        const paths = data.map((file) => `${folderOf(userId)}${file.name}`);
        const { error: removeError } = await supabase.storage.from(bucket).remove(paths);
        if (removeError) {
          console.error(`Could not delete files from "${bucket}":`, removeError.message);
          return;
        }
      }
    }),
  );
}
