import Link from 'next/link';
import Logo from '@/components/site/Logo';
import { SideNavMenu, type PublicPage } from '@/components/site/SideNav';
import { display } from '@/lib/fonts';
import { hasSessionCookie } from '@/lib/supabase/auth';

const pill =
  'inline-flex h-9 items-center gap-2 rounded-full px-2.5 transition-[color,background-color,border-color,box-shadow] duration-200 sm:h-10';

/** The site's own top bar (not the one on people's portfolios). It stays in view while scrolling. */
export default async function PublicHeader({ current }: { current: PublicPage }) {
  const signedIn = await hasSessionCookie();
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-canvas/90 backdrop-blur-md">
      <div className="flex h-16 items-center gap-2 px-4 sm:px-6">
        <SideNavMenu current={current} />
        <Link
          href="/"
          className={`${display.className} flex items-center gap-2 text-xl font-bold sm:text-2xl tracking-tight text-white`}
        >
          <Logo className="h-7 w-7 shrink-0 sm:h-8 sm:w-8" />
          {/* The narrowest phones have room for the symbol only. */}
          <span className="max-[350px]:sr-only">Portfolio</span>
        </Link>
        <nav
          aria-label="Account"
          className="ml-auto flex items-center gap-1 whitespace-nowrap text-sm font-medium sm:gap-3 sm:text-[0.9375rem]"
        >
          {signedIn ? (
            <Link
              href="/dashboard"
              className={`${pill} bg-amber-500 font-semibold text-stone-950 hover:bg-amber-400 hover:shadow-glow-button sm:px-5`}
            >
              Dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className={`${pill} border border-white/25 text-white hover:border-amber-400 hover:bg-amber-500/10 sm:px-5`}
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className={`${pill} bg-amber-500 font-semibold text-stone-950 hover:bg-amber-400 hover:shadow-glow-button sm:px-5`}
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
