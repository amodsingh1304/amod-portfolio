import { NextResponse, type NextRequest } from 'next/server';
import { cleanFileName, detectFileType } from '@/lib/fileType';
import { NO_STORE, isSameOrigin, jsonError, tooManyRequests } from '@/lib/http';
import { requireUser } from '@/lib/authApi';
import { rateLimit } from '@/lib/rateLimit';
import { StorageQuotaError, uploadFile } from '@/lib/storage';
import { getSupabase } from '@/lib/supabase/admin';
import { UPLOAD_RULES, formatBytes, isUploadKind } from '@/lib/uploads';

/** Room for the multipart envelope around the file itself. */
const FORM_OVERHEAD_BYTES = 64 * 1024;

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  if (!getSupabase()) return jsonError('File upload needs Supabase to be configured', 503);

  const kind = request.nextUrl.searchParams.get('kind');
  if (!isUploadKind(kind)) return jsonError('Unknown upload kind', 400);
  const rules = UPLOAD_RULES[kind];

  const limit = await rateLimit(`uploads:${user.id}`, 30, 10 * 60 * 1000);
  if (limit.limited) return tooManyRequests('Too many uploads. Try again later.', limit);

  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > rules.maxBytes + FORM_OVERHEAD_BYTES) {
    return jsonError(`File must be ${formatBytes(rules.maxBytes)} or smaller`, 413);
  }

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get('file');
  } catch {
    return jsonError('Expected a multipart form upload', 400);
  }
  if (!(file instanceof File)) return jsonError('No file provided', 400);
  if (file.size > rules.maxBytes)
    return jsonError(`File must be ${formatBytes(rules.maxBytes)} or smaller`, 413);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = detectFileType(bytes);
  if (!type || !(rules.types as readonly string[]).includes(type)) {
    return jsonError(`Only ${rules.types.join(', ').toUpperCase()} files are allowed`, 415);
  }

  try {
    const url = await uploadFile(kind, bytes, type, user.id);
    const fileName = cleanFileName(file.name, `${kind}.${type === 'jpeg' ? 'jpg' : type}`);
    return NextResponse.json({ url, fileName }, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof StorageQuotaError) return jsonError(error.message, 409);
    console.error('Upload failed:', error);
    return jsonError('Upload failed. Please try again.', 500);
  }
}
