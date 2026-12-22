import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import AuthCard, { FormAlert, authLink } from '@/components/admin/AuthCard';
import LoginForm from '@/components/admin/LoginForm';
import { safeNextPath } from '@/lib/authApi';
import { getCurrentUser } from '@/lib/supabase/auth';

export const metadata: Metadata = { title: 'Log in', robots: { index: false } };

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  if (await getCurrentUser()) redirect(next);

  return (
    <AuthCard
      title="Log in"
      footer={
        <>
          <p>
            <Link href="/forgot-password" className={authLink}>
              Forgot password?
            </Link>
          </p>
          <p className="text-slate-400">
            New here?{' '}
            <Link href="/signup" className={authLink}>
              Create an account
            </Link>
          </p>
        </>
      }
    >
      {params.error === 'link' && (
        <div className="mb-5">
          <FormAlert tone="error">
            That email link was already used or has expired. If you already confirmed your email, just log in
            below.
          </FormAlert>
        </div>
      )}
      <LoginForm next={next} />
    </AuthCard>
  );
}
