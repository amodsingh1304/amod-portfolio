import type { Metadata } from 'next';
import Link from 'next/link';
import { Fragment, type CSSProperties } from 'react';
import LivePortfolio, { type Profession } from '@/components/site/LivePortfolio';
import PublicHeader from '@/components/site/PublicHeader';
import { CATEGORIES } from '@/lib/content/categories';
import { CATEGORY_IDS } from '@/lib/content/schema';
import { display } from '@/lib/fonts';

export const metadata: Metadata = {
  title: 'Create your portfolio',
  description:
    'Portfolios for engineers, doctors, teachers, freelancers, students and more. Create your own and share one link.',
  alternates: { canonical: '/' },
};

const HEADLINE = 'Show your skills and experience to the world';

const PROFESSIONS: Profession[] = CATEGORY_IDS.filter((id) => id !== 'other').map((id) => ({
  label: CATEGORIES[id].label,
  sections: CATEGORIES[id].sections,
}));

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader />
      <main id="main" className="home-hero flex flex-1 items-center">
        <div className="container-p grid w-full items-center gap-14 py-12 lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-16 lg:py-10">
          <div>
            <h1
              className={`${display.className} text-5xl font-bold leading-none tracking-tight text-white sm:text-7xl xl:text-[5.25rem]`}
            >
              {HEADLINE.split(' ').map((word, index) => (
                <Fragment key={word}>
                  <span className="rise-word">
                    <span style={{ '--i': index } as CSSProperties}>{word}</span>
                  </span>{' '}
                </Fragment>
              ))}
            </h1>
            <p className="rise mt-7 max-w-xl text-balance text-lg leading-relaxed text-stone-300 [--delay:500ms] md:text-xl">
              Easily create your own profile to match your profession. Explain your work, and share it with
              anyone.
            </p>
            <Link
              href="/signup"
              className="rise mt-9 inline-block rounded-full bg-amber-500 px-8 py-4 text-lg font-semibold text-stone-950 transition-[background-color,box-shadow] duration-300 [--delay:650ms] hover:bg-amber-400 hover:shadow-glow-button"
            >
              Create your portfolio
            </Link>
          </div>
          <LivePortfolio professions={PROFESSIONS} />
        </div>
      </main>
      <footer className="border-t border-white/10">
        <p className="container-p py-6 text-sm text-stone-400">© {new Date().getFullYear()} Portfolio</p>
      </footer>
    </div>
  );
}
