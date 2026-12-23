import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import AdminDashboard from '@/components/admin/AdminDashboard';
import AuthCard from '@/components/admin/AuthCard';
import SetupForm from '@/components/admin/SetupForm';
import { getOwnPortfolio, type Portfolio } from '@/lib/portfolios';
import { getSupabase } from '@/lib/supabase/admin';
import { getCurrentUser } from '@/lib/supabase/auth';
import { normalizeUsername } from '@/lib/username';

export const metadata: Metadata = { title: 'Dashboard', robots: { index: false } };

export default async function DashboardPage({ searchParams }: PageProps<'/dashboard'>) {
  // The proxy already redirects signed-out visitors; this is the authoritative check.
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const { tab } = await searchParams;

  let portfolio: Portfolio | null;
  try {
    portfolio = await getOwnPortfolio(user.id);
  } catch {
    // Never open the editor on fallback content: saving it would overwrite the real content.
    return (
      <main
        id="main"
        className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center"
      >
        <h1 className="text-2xl font-semibold">Your portfolio could not be loaded</h1>
        <p className="max-w-md text-slate-400">Please reload this page in a moment.</p>
      </main>
    );
  }

  if (!portfolio) {
    const suggested = typeof user.user_metadata?.username === 'string' ? user.user_metadata.username : '';
    return (
      <AuthCard title="Create your portfolio" wide>
        <SetupForm suggested={normalizeUsername(suggested)} />
      </AuthCard>
    );
  }

  return (
    <AdminDashboard
      initialContent={portfolio.content}
      uploadsEnabled={Boolean(getSupabase())}
      email={user.email ?? ''}
      initialUsername={portfolio.username}
      initialPublished={portfolio.published}
      initialVersion={portfolio.updatedAt}
      initialTab={tab === 'settings' ? 'settings' : undefined}
    />
  );
}
