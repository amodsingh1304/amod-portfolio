import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE_OPTIONS } from '@/lib/supabase/cookies';

/**
 * Refreshes the Supabase session (Server Components cannot write cookies) for the pages that show
 * who is signed in, and sends signed-out visitors of the dashboard to the login page before any of
 * its code runs. Pages and API routes still check the user themselves; this is the fast first gate.
 */
export async function proxy(request: NextRequest) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  const isPublic = !request.nextUrl.pathname.startsWith('/dashboard');
  // Visitors without a login have nothing to refresh, so public pages stay as fast as before.
  if (isPublic && !(url && key && request.cookies.getAll().some(({ name }) => name.startsWith('sb-')))) {
    return NextResponse.next();
  }
  const login = new URL('/login', request.url);
  login.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search);
  if (!url || !key) return NextResponse.redirect(login);

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookieOptions: SESSION_COOKIE_OPTIONS,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [header, value] of Object.entries(headers)) response.headers.set(header, value);
      },
    },
  });

  const { data } = await supabase.auth.getUser();
  if (!data.user && !isPublic) return NextResponse.redirect(login);

  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export const config = {
  matcher: [
    '/',
    '/about',
    '/contact',
    '/portfolios',
    '/privacy',
    '/delete-account',
    '/report',
    '/dashboard',
    '/dashboard/:path*',
  ],
};
