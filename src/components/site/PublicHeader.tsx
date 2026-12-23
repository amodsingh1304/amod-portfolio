import Link from 'next/link';
import Logo from '@/components/site/Logo';
import { display } from '@/lib/fonts';

const pill =
  'inline-flex h-9 items-center gap-2 rounded-full px-2.5 transition-[color,background-color,border-color,box-shadow] duration-200 sm:h-10';

/** The site's own top bar (not the one on people's portfolios). It stays in view while scrolling. */
export default function PublicHeader({ current }: { current?: 'portfolios' }) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-canvas/90 backdrop-blur-md">
      <div className="container-p flex h-16 items-center justify-between gap-2">
        <Link
          href="/"
          className={`${display.className} flex items-center gap-2 text-xl font-bold sm:text-2xl tracking-tight text-white`}
        >
          <Logo className="h-7 w-7 shrink-0 sm:h-8 sm:w-8" />
          {/* The narrowest phones have room for the symbol only. */}
          <span className="max-[385px]:sr-only">Portfolio</span>
        </Link>
        <nav
          aria-label="Main"
          className="flex items-center gap-1 whitespace-nowrap text-sm font-medium sm:gap-3 sm:text-[0.9375rem]"
        >
          <Link
            href="/portfolios"
            aria-current={current === 'portfolios' ? 'page' : undefined}
            className={`${pill} text-stone-200 hover:bg-white/10 hover:text-white aria-[current=page]:bg-amber-500/15 aria-[current=page]:text-amber-300 sm:px-4`}
          >
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
              className="hidden h-4 w-4 text-amber-500 sm:block"
            >
              {[
                [2, 2],
                [11, 2],
                [2, 11],
                [11, 11],
              ].map(([x, y]) => (
                <rect key={`${x}-${y}`} x={x} y={y} width="7" height="7" rx="2" />
              ))}
            </svg>
            <span className="hidden sm:inline">Published profiles</span>
            <span className="sm:hidden">Profiles</span>
          </Link>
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
        </nav>
      </div>
    </header>
  );
}
