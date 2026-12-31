import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import PortfolioView from '@/components/site/PortfolioView';
import { getOwnPortfolio } from '@/lib/portfolios';
import { getCurrentUser } from '@/lib/supabase/auth';

export const metadata: Metadata = { title: 'Preview', robots: { index: false } };

/** The signed-in user's saved portfolio, as visitors will see it, even before it is published. */
export default async function PreviewPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const portfolio = await getOwnPortfolio(user.id);
  if (!portfolio) redirect('/dashboard');

  return (
    <>
      <PortfolioView content={portfolio.content} username={portfolio.username} />
      {/* At the bottom, because the portfolio's own bar covers the top. */}
      <p className="sticky bottom-0 z-50 bg-amber-500 px-4 py-2 text-center text-sm font-medium text-on-accent">
        Preview of your saved portfolio{portfolio.published ? '' : ' (not published yet)'} ·{' '}
        <Link href="/dashboard" className="underline">
          Back to dashboard
        </Link>
      </p>
    </>
  );
}
