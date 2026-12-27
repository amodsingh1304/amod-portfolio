import type { Metadata } from 'next';
import InfoPage from '@/components/site/InfoPage';
import ReportForm from '@/components/site/ReportForm';
import { REPORT_REASONS } from '@/lib/constants';
import { isUsername, normalizeUsername } from '@/lib/username';

export const metadata: Metadata = {
  title: 'Report a profile or contact us',
  description: 'Tell us about a fake or harmful profile, or ask about your account.',
  alternates: { canonical: '/report' },
};

export default async function ReportPage({ searchParams }: PageProps<'/report'>) {
  const { profile, reason } = await searchParams;
  const username = typeof profile === 'string' ? normalizeUsername(profile) : '';
  return (
    <InfoPage
      title="Report a profile or contact us"
      intro="Tell us about a fake or harmful profile, or ask about your account."
    >
      <ReportForm
        initialProfile={isUsername(username) ? username : ''}
        initialReason={REPORT_REASONS.find(({ id }) => id === reason)?.id ?? ''}
      />
    </InfoPage>
  );
}
