import { NextRequest, NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/session';
import { supabase } from '@/lib/contentStore';
import { MAX_PDF_BYTES, savePdf } from '@/lib/documentStore';

export const fetchCache = 'force-no-store';

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: NextRequest) {
  if (!isAuthenticated(request)) return fail('Unauthorized', 401);
  if (!supabase) return fail('File upload needs Supabase to be configured', 503);

  const kind = request.nextUrl.searchParams.get('kind');
  if (kind !== 'resume' && kind !== 'project') return fail('Unknown document kind', 400);

  try {
    const file = (await request.formData()).get('file');
    if (!file || typeof file === 'string') return fail('No file provided', 400);
    if (file.size > MAX_PDF_BYTES) return fail('File must be 4 MB or smaller', 400);

    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.subarray(0, 5).toString('latin1') !== '%PDF-') {
      return fail('Only PDF files are allowed', 400);
    }

    const url = await savePdf(kind, buffer);
    const fileName = file.name.replace(/[^\w .()-]+/g, '_').slice(-100) || `${kind}.pdf`;
    return NextResponse.json({ url, fileName });
  } catch (error) {
    console.error('Document upload error:', error);
    return fail('Upload failed', 500);
  }
}
