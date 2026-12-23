import type { Metadata } from 'next';
import PublicShell from '@/components/site/PublicShell';
import PublishedProfiles from '@/components/site/PublishedProfiles';

export const metadata: Metadata = {
  title: 'Published profiles',
  description: 'Portfolios of engineers, doctors, teachers, freelancers, students and more.',
  alternates: { canonical: '/portfolios' },
};

export default function PortfoliosPage({ searchParams }: PageProps<'/portfolios'>) {
  return (
    <PublicShell current="portfolios">
      <main id="main" className="flex-1">
        <PublishedProfiles searchParams={searchParams} />
      </main>
    </PublicShell>
  );
}
