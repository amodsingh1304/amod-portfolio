// Server-only PDF storage in public Supabase Storage buckets.
import { supabase } from '@/lib/contentStore';

export const BUCKETS = { resume: 'resume', project: 'project-docs' } as const;
export type DocumentKind = keyof typeof BUCKETS;
// Vercel rejects request bodies over 4.5 MB.
export const MAX_PDF_BYTES = 4 * 1024 * 1024;

export async function savePdf(kind: DocumentKind, file: Buffer): Promise<string> {
  if (!supabase) throw new Error('Supabase is not configured');
  const bucket = BUCKETS[kind];

  const { error: bucketError } = await supabase.storage.getBucket(bucket);
  if (bucketError) {
    const { error } = await supabase.storage.createBucket(bucket, {
      public: true,
      fileSizeLimit: MAX_PDF_BYTES,
      allowedMimeTypes: ['application/pdf'],
    });
    if (error) throw error;
  }

  const path = `${kind}-${Date.now()}.pdf`;
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, file, { contentType: 'application/pdf' });
  if (error) throw error;

  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

// Deletes replaced or removed files so their links stop working.
export async function deleteUnusedPdfs(kind: DocumentKind, usedUrls: string[]): Promise<void> {
  if (!supabase) return;

  const bucket = supabase.storage.from(BUCKETS[kind]);
  const { data } = await bucket.list('', { limit: 1000 });
  const stale = (data || [])
    .map((f) => f.name)
    .filter((name) => !usedUrls.some((url) => url.endsWith(`/${name}`)));
  if (stale.length) {
    const { error } = await bucket.remove(stale);
    if (error) console.error('Document cleanup error:', error);
  }
}
