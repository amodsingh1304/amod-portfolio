import Link from 'next/link';
import { CATEGORIES } from '@/lib/content/categories';
import { initialsOf } from '@/lib/content/view';
import type { PortfolioCard } from '@/lib/portfolios';

const photoSize = 'h-14 w-14 shrink-0 rounded-full sm:h-16 sm:w-16';

/** Small tiles for published portfolios, two across on phones. The whole tile opens the portfolio. */
export default function PortfolioGrid({ portfolios }: { portfolios: PortfolioCard[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
      {portfolios.map(({ username, name, title, photo, category }) => (
        <li key={username} className="min-w-0">
          <Link
            href={`/${username}`}
            prefetch={false}
            className="flex h-full flex-col items-center rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-4 text-center transition-colors hover:border-amber-400/60 hover:bg-white/[0.07] sm:p-5"
          >
            {photo ? (
              <img
                src={photo}
                alt=""
                loading="lazy"
                decoding="async"
                className={`${photoSize} object-cover`}
              />
            ) : (
              <span
                aria-hidden="true"
                className={`${photoSize} flex items-center justify-center bg-gradient-to-br from-amber-400 to-orange-600 text-lg font-bold text-stone-950`}
              >
                {initialsOf(name || username)}
              </span>
            )}
            <span className="mt-3 line-clamp-2 w-full break-words text-[0.9375rem] font-semibold leading-snug text-white sm:text-base">
              {name || username}
            </span>
            <span className="hidden w-full truncate text-sm text-stone-400 sm:block">@{username}</span>
            {title && (
              <span title={title} className="mt-1 w-full truncate text-[0.8125rem] text-stone-300 sm:text-sm">
                {title}
              </span>
            )}
            <span className="mt-auto pt-2 text-[0.8125rem] font-medium text-amber-300 sm:text-sm">
              {CATEGORIES[category].label}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
