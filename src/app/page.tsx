import type { Metadata } from 'next';
import Link from 'next/link';
import { Fragment, type CSSProperties } from 'react';
import LivePortfolio, { type Profession } from '@/components/site/LivePortfolio';
import PublicShell from '@/components/site/PublicShell';
import StartLink from '@/components/site/StartLink';
import { isAiConfigured } from '@/lib/ai';
import { CATEGORIES } from '@/lib/content/categories';
import { CATEGORY_IDS } from '@/lib/content/schema';
import { display } from '@/lib/fonts';
import { hasSessionCookie } from '@/lib/supabase/auth';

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

export default async function HomePage() {
  const signedIn = await hasSessionCookie();
  return (
    <PublicShell current="home">
      <main id="main" className="home-hero flex flex-1 items-center">
        <div className="container-p grid w-full items-center gap-14 py-12 lg:grid-cols-[minmax(0,1fr)_25rem] lg:gap-16 lg:py-10">
          <div>
            <h1
              className={`${display.className} text-5xl font-bold leading-none tracking-tight text-white sm:text-7xl min-[1400px]:text-[5.25rem]`}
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
            <div className="rise mt-9 flex flex-wrap items-center gap-x-7 gap-y-4 [--delay:650ms]">
              <StartLink signedIn={signedIn} />
              <Link href="/about" className="text-lg font-semibold text-amber-400 hover:underline">
                See how it works
              </Link>
            </div>
            {isAiConfigured() && (
              <p className="rise mt-6 text-stone-300 [--delay:750ms]">
                <strong className="font-semibold text-white">Have a resume?</strong> Upload it, and AI fills
                in your profile for you.
              </p>
            )}
          </div>
          <LivePortfolio professions={PROFESSIONS} />
        </div>
      </main>
    </PublicShell>
  );
}
