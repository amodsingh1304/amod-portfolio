import { NextResponse, type NextRequest } from 'next/server';
import { NO_STORE, isSameOrigin, jsonError } from '@/lib/http';
import { SESSION_COOKIE, sessionCookieOptions } from '@/lib/session';

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);

  const response = NextResponse.json({ success: true }, { headers: NO_STORE });
  response.cookies.set(SESSION_COOKIE, '', { ...sessionCookieOptions(request.nextUrl), maxAge: 0 });
  return response;
}
