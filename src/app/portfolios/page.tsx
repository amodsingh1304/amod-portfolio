import type { Metadata } from 'next';
import PublicHeader from '@/components/site/PublicHeader';
import PublishedProfiles from '@/components/site/PublishedProfiles';

export const metadata: Metadata = {
  title: 'Published profiles',
  description: 'Portfolios of engineers, doctors, teachers, freelancers, students and more.',
  alternates: { canonical: '/portfolios' },
};

export default function PortfoliosPage({ searchParams }: PageProps<'/portfolios'>) {
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader current="portfolios" />
      <main id="main" className="flex-1">
        <PublishedProfiles searchParams={searchParams} />
      </main>
      <footer className="border-t border-white/10">
        <p className="container-p py-6 text-sm text-stone-400">© {new Date().getFullYear()} Portfolio</p>
      </footer>
    </div>
  );
}
