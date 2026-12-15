import { NextResponse, type NextRequest } from 'next/server';
import { isAuthenticated } from '@/lib/session';

const LOGIN = '/admin/login';
const DASHBOARD = '/admin/dashboard';
/** Admin pages a signed-out visitor must be able to open. */
const PUBLIC_PAGES = new Set([LOGIN, '/admin/forgot-password', '/admin/reset-password']);

/**
 * Sends signed-out visitors to the login page before any admin page code runs. This checks only
 * the cookie's signature (no database read); each page and API route then checks the session in
 * full, including whether a password change has ended it.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC_PAGES.has(pathname)) return NextResponse.next();

  if (!isAuthenticated(request.cookies)) {
    return NextResponse.redirect(new URL(LOGIN, request.url));
  }
  if (pathname === '/admin' || pathname === '/admin/') {
    return NextResponse.redirect(new URL(DASHBOARD, request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/admin', '/admin/:path*'],
};
