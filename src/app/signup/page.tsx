import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import AuthCard, { authLink } from '@/components/admin/AuthCard';
import SignupForm from '@/components/admin/SignupForm';
import { getCurrentUser } from '@/lib/supabase/auth';

export const metadata: Metadata = { title: 'Create your account' };

export default async function SignupPage() {
  if (await getCurrentUser()) redirect('/dashboard');

  return (
    <AuthCard
      title="Create your account"
      footer={
        <p className="text-slate-400">
          Already have an account?{' '}
          <Link href="/login" className={authLink}>
            Log in
          </Link>
        </p>
      }
    >
      <SignupForm />
      <p className="mt-5 text-center text-sm text-slate-400">
        Read our{' '}
        <Link href="/privacy" className={authLink}>
          privacy policy
        </Link>{' '}
        to see how we use your information.
      </p>
    </AuthCard>
  );
}
