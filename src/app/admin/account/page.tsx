import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import AuthCard, { authLink } from '@/components/admin/AuthCard';
import ChangePasswordForm from '@/components/admin/ChangePasswordForm';
import RecoveryEmailForm from '@/components/admin/RecoveryEmailForm';
import { hasAdminSession } from '@/lib/auth/admin';
import { readCredentials } from '@/lib/auth/store';

export const metadata = { title: 'Account' };

export default async function AccountPage() {
  if (!(await hasAdminSession(await cookies()))) redirect('/admin/login');

  const { recoveryEmail } = await readCredentials();

  return (
    <AuthCard
      title="Account"
      footer={
        <Link href="/admin/dashboard" className={authLink}>
          ← Back to dashboard
        </Link>
      }
    >
      <section aria-labelledby="recovery-heading">
        <h2 id="recovery-heading" className="mb-4 text-lg font-semibold text-slate-100">
          Password recovery email
        </h2>
        <RecoveryEmailForm boundEmail={recoveryEmail} />
      </section>
      <section aria-labelledby="password-heading" className="mt-8 border-t border-white/10 pt-8">
        <h2 id="password-heading" className="mb-4 text-lg font-semibold text-slate-100">
          Change password
        </h2>
        <ChangePasswordForm />
      </section>
    </AuthCard>
  );
}
