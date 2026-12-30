import Link from 'next/link';
import type { CSSProperties } from 'react';
import MessageButton from '@/components/messages/MessageButton';
import { CATEGORIES } from '@/lib/content/categories';
import { initialsOf } from '@/lib/content/view';
import type { PortfolioCard } from '@/lib/portfolios';

const photoSize = 'h-14 w-14 rounded-full ring-4 ring-surface sm:h-[4.5rem] sm:w-[4.5rem]';

/**
 * Cards for published portfolios, two across on phones. The card opens the portfolio, and its
 * cover has the colours the owner chose. Signed-in visitors can also write from it.
 */
export default function PortfolioGrid({
  portfolios,
  messageable,
}: {
  portfolios: PortfolioCard[];
  /** Usernames the visitor can write to. */
  messageable: Set<string>;
}) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {portfolios.map(({ username, name, title, photo, category, theme }, index) => (
        <li
          key={username}
          className="rise min-w-0"
          style={{ '--delay': `${Math.min(index, 8) * 60}ms` } as CSSProperties}
        >
          <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface text-center shadow-lg shadow-shade/20 transition duration-300 hover:-translate-y-1 hover:shadow-2xl hover:shadow-shade/40 motion-reduce:hover:translate-y-0">
            <span data-theme={theme} aria-hidden="true" className="block h-12 shrink-0 sm:h-16">
              <span className="card-cover block h-full bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500" />
            </span>
            <div className="flex flex-1 flex-col items-center px-3 pb-3 sm:px-4 sm:pb-4">
              <span className="-mt-7 shrink-0 sm:-mt-9">
                {photo ? (
                  <img
                    src={photo}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className={`${photoSize} relative bg-surface object-cover`}
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className={`${photoSize} gloss relative flex items-center justify-center text-lg font-bold text-pure sm:text-2xl`}
                  >
                    {initialsOf(name || username)}
                  </span>
                )}
              </span>
              {/* The link covers the whole card; only the Message button sits above it. */}
              <Link
                href={`/${username}`}
                prefetch={false}
                target="_blank"
                rel="noopener"
                className="mt-2 w-full outline-none after:absolute after:inset-0 after:rounded-2xl after:-outline-offset-2 focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-amber-500"
              >
                <span className="line-clamp-2 break-words font-semibold leading-snug text-white">
                  {name || username}
                </span>
                <span className="hidden truncate text-xs text-stone-400 sm:block">@{username}</span>
                {title && (
                  <span
                    title={title}
                    className="mt-1 line-clamp-2 text-balance break-words text-[0.8125rem] leading-snug text-stone-300"
                  >
                    {title}
                  </span>
                )}
                <span className="sr-only">(opens in a new tab)</span>
              </Link>
              <span className="mb-3 mt-2 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                {CATEGORIES[category].label}
              </span>
              <div className="mt-auto flex w-full gap-2">
                <span
                  aria-hidden="true"
                  className="hidden flex-1 items-center justify-center whitespace-nowrap rounded-full bg-amber-500/10 px-1.5 py-1.5 text-[0.8125rem] font-semibold text-amber-400 transition-colors group-hover:bg-amber-500/20 sm:flex"
                >
                  View{!messageable.has(username) && ' portfolio'} ↗
                </span>
                {messageable.has(username) && <MessageButton username={username} name={name || username} />}
              </div>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
