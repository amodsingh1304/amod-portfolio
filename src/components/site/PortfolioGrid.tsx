import Link from 'next/link';
import type { CSSProperties } from 'react';
import { CATEGORIES } from '@/lib/content/categories';
import { initialsOf } from '@/lib/content/view';
import type { PortfolioCard } from '@/lib/portfolios';

const photoSize = 'h-16 w-16 rounded-full ring-4 ring-surface sm:h-24 sm:w-24';

/**
 * Cards for published portfolios, two across on phones. The whole card opens the portfolio, and its
 * cover has the colours the owner chose.
 */
export default function PortfolioGrid({ portfolios }: { portfolios: PortfolioCard[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
      {portfolios.map(({ username, name, title, photo, category, theme }, index) => (
        <li
          key={username}
          className="rise min-w-0"
          style={{ '--delay': `${Math.min(index, 8) * 60}ms` } as CSSProperties}
        >
          <Link
            href={`/${username}`}
            prefetch={false}
            target="_blank"
            rel="noopener"
            className="group flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface text-center shadow-lg shadow-shade/20 transition duration-300 hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-shade/40 motion-reduce:hover:translate-y-0 sm:rounded-3xl"
          >
            <span data-theme={theme} aria-hidden="true" className="block h-14 shrink-0 sm:h-24">
              <span className="card-cover block h-full bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500" />
            </span>
            <span className="flex flex-1 flex-col items-center px-3 pb-4 sm:px-5 sm:pb-5">
              <span className="relative -mt-8 shrink-0 sm:-mt-12">
                {photo ? (
                  <img
                    src={photo}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className={`${photoSize} bg-surface object-cover`}
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className={`${photoSize} gloss flex items-center justify-center text-xl font-bold text-pure sm:text-3xl`}
                  >
                    {initialsOf(name || username)}
                  </span>
                )}
              </span>
              <span className="mt-2.5 line-clamp-2 w-full break-words font-semibold leading-snug text-white sm:mt-3 sm:text-lg">
                {name || username}
              </span>
              <span className="hidden w-full truncate text-sm text-stone-400 sm:block">@{username}</span>
              {title && (
                <span
                  title={title}
                  className="mt-1 line-clamp-2 w-full text-balance break-words text-[0.8125rem] leading-snug text-stone-300 sm:mt-2 sm:text-sm"
                >
                  {title}
                </span>
              )}
              <span className="mt-auto pt-3">
                <span className="inline-block rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
                  {CATEGORIES[category].label}
                </span>
              </span>
            </span>
            <span className="hidden border-t border-white/10 py-3 text-sm font-semibold text-amber-400 transition-colors group-hover:bg-amber-500/10 sm:block">
              View portfolio{' '}
              <span
                aria-hidden="true"
                className="inline-block transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              >
                ↗
              </span>
            </span>
            <span className="sr-only">(opens in a new tab)</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
