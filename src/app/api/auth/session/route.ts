import { NextRequest, NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/session';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const authenticated = isAuthenticated(request);
  return NextResponse.json({ authenticated }, { status: authenticated ? 200 : 401 });
}
