import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import AuthCard, { authLink } from '@/components/admin/AuthCard';
import ChangePasswordForm from '@/components/admin/ChangePasswordForm';
import ChangeUsernameForm from '@/components/admin/ChangeUsernameForm';
import DeleteAccountForm from '@/components/admin/DeleteAccountForm';
import { getOwnPortfolio } from '@/lib/portfolios';
import { getCurrentUser } from '@/lib/supabase/auth';

export const metadata: Metadata = { title: 'Settings', robots: { index: false } };

/**
 * The same settings outside the dashboard: for choosing a new password after a reset email, and for
 * accounts without a portfolio yet.
 */
export default async function AccountPage({ searchParams }: PageProps<'/dashboard/account'>) {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  const { reset } = await searchParams;
  const portfolio = await getOwnPortfolio(user.id).catch(() => null);
  if (portfolio && !reset) redirect('/dashboard?tab=settings');

  return (
    <AuthCard
      title="Settings"
      footer={
        <Link href="/dashboard" className={authLink}>
          ← Back to dashboard
        </Link>
      }
    >
      <p className="mb-8 text-center text-sm text-slate-400">
        Signed in as <span className="font-medium text-slate-200">{user.email}</span>
      </p>
      <section aria-labelledby="password-heading">
        <h2 id="password-heading" className="mb-4 text-lg font-semibold text-slate-100">
          {reset ? 'Set a new password' : 'Change password'}
        </h2>
        <ChangePasswordForm fromResetLink={reset === '1'} />
      </section>
      {portfolio && (
        <section aria-labelledby="username-heading" className="mt-8 border-t border-white/10 pt-8">
          <h2 id="username-heading" className="mb-4 text-lg font-semibold text-slate-100">
            Portfolio address
          </h2>
          <ChangeUsernameForm current={portfolio.username} />
        </section>
      )}
      <section aria-labelledby="delete-heading" className="mt-8 border-t border-white/10 pt-8">
        <h2 id="delete-heading" className="mb-4 text-lg font-semibold text-red-300">
          Delete account
        </h2>
        <DeleteAccountForm />
      </section>
    </AuthCard>
  );
}
