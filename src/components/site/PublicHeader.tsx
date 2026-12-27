import Link from 'next/link';
import { Suspense } from 'react';
import AccountLink, { DashboardLink } from '@/components/site/AccountLink';
import LogoutButton from '@/components/site/LogoutButton';
import Logo from '@/components/site/Logo';
import { SideNavMenu, type SitePage } from '@/components/site/SideNav';
import { display } from '@/lib/fonts';
import { hasSessionCookie } from '@/lib/supabase/auth';

const pill =
  'inline-flex outline-pure h-9 items-center gap-2 rounded-full px-2.5 transition-[color,background-color,border-color,box-shadow] duration-200 sm:h-10';

/** The site's own top bar (not the one on people's portfolios). It stays in view while scrolling. */
export default async function PublicHeader({ current }: { current?: SitePage }) {
  const signedIn = await hasSessionCookie();
  return (
    <header className="sticky top-0 z-30 gloss-bar text-pure">
      <div className="flex h-16 items-center gap-2 px-4 sm:px-6">
        <SideNavMenu current={current} signedIn={signedIn} />
        <Link
          href="/"
          className={`${display.className} flex items-center gap-2 text-xl font-bold sm:text-2xl tracking-tight outline-pure`}
        >
          <Logo className="h-7 w-7 shrink-0 sm:h-8 sm:w-8" />
          {/* Narrow phones have room for the symbol only, sooner when a name is shown beside it. */}
          <span className={signedIn ? 'max-[430px]:sr-only' : 'max-[350px]:sr-only'}>Portfolio</span>
        </Link>
        <nav
          aria-label="Account"
          className="ml-auto flex items-center gap-1 whitespace-nowrap text-sm font-medium sm:gap-3 sm:text-[0.9375rem]"
        >
          {signedIn ? (
            <>
              <Suspense fallback={<DashboardLink />}>
                <AccountLink />
              </Suspense>
              <LogoutButton />
            </>
          ) : (
            <>
              <Link
                href="/login"
                className={`${pill} border border-pure/50 hover:border-pure hover:bg-pure/10 sm:px-5`}
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className={`${pill} sheen bg-pure font-semibold text-amber-500 hover:bg-pure/90 sm:px-5`}
              >
                Sign up
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
