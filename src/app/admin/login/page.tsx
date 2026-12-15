import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import AuthCard, { authLink } from '@/components/admin/AuthCard';
import LoginForm from '@/components/admin/LoginForm';
import { hasAdminSession } from '@/lib/auth/admin';

export const metadata = { title: 'Log in' };

export default async function AdminLoginPage() {
  // Checked here rather than in the proxy, so a session ended by a password change shows the form.
  if (await hasAdminSession(await cookies())) redirect('/admin/dashboard');

  return (
    <AuthCard
      title="Admin Login"
      footer={
        <>
          <p>
            <Link href="/admin/forgot-password" className={authLink}>
              Forgot password?
            </Link>
          </p>
          <p>
            <Link href="/" className={authLink}>
              ← Back to portfolio
            </Link>
          </p>
        </>
      }
    >
      <LoginForm />
    </AuthCard>
  );
}
