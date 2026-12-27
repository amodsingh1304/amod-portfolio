import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import PortfolioView from '@/components/site/PortfolioView';
import { SITE_THEME, THEMES } from '@/lib/content/themes';
import { publicIdentity, summaryOf } from '@/lib/content/view';
import { getPublishedPortfolio } from '@/lib/portfolios';

// Each portfolio is rendered on its first visit and cached. Saving or publishing in the
// dashboard refreshes it right away; this is only a safety net.
export const revalidate = 3600;

/** No portfolio is built ahead of time; all are rendered on demand, then cached. */
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: PageProps<'/[username]'>): Promise<Metadata> {
  const { username } = await params;
  const portfolio = await getPublishedPortfolio(username);
  if (!portfolio) return { title: 'Portfolio not found' };

  const { label, title } = publicIdentity(portfolio.content, username);
  const pageTitle = [label, title].filter(Boolean).join(' — ');
  const description = summaryOf(portfolio.content) || `${label}'s portfolio`;
  return {
    title: pageTitle,
    description,
    alternates: { canonical: `/${username}` },
    openGraph: { type: 'profile', url: `/${username}`, title: pageTitle, description },
    twitter: { card: 'summary_large_image', title: pageTitle, description },
  };
}

/** The phone browser's own bars take the portfolio's colours. */
export async function generateViewport({ params }: PageProps<'/[username]'>): Promise<Viewport> {
  const { username } = await params;
  const portfolio = await getPublishedPortfolio(username);
  const { canvas, light } = THEMES[portfolio?.content.theme ?? SITE_THEME];
  return { themeColor: canvas, colorScheme: light ? 'light' : 'dark' };
}

export default async function PortfolioPage({ params }: PageProps<'/[username]'>) {
  const { username } = await params;
  const portfolio = await getPublishedPortfolio(username);
  if (!portfolio) notFound();

  return <PortfolioView content={portfolio.content} username={portfolio.username} />;
}
