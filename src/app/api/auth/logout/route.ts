import { NextResponse, type NextRequest } from 'next/server';
import { NO_STORE, isSameOrigin, jsonError } from '@/lib/http';
import { authKeys, createAuthClient } from '@/lib/supabase/auth';

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);
  if (authKeys()) {
    const supabase = await createAuthClient();
    // Ends this session only; other devices stay signed in.
    await supabase.auth.signOut({ scope: 'local' });
  }
  return NextResponse.json({ success: true }, { headers: NO_STORE });
}
