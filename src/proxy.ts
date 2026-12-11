import { NextResponse, type NextRequest } from 'next/server';
import { isAuthenticated } from '@/lib/session';

const LOGIN = '/admin/login';
const DASHBOARD = '/admin/dashboard';

/**
 * Redirects admin pages on the server, before any page code is sent:
 * signed-out visitors go to the login page, signed-in admins skip it.
 * API routes and the dashboard page still check the session themselves.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const signedIn = isAuthenticated(request.cookies);

  if (pathname === LOGIN) {
    return signedIn ? NextResponse.redirect(new URL(DASHBOARD, request.url)) : NextResponse.next();
  }
  if (!signedIn) {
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
