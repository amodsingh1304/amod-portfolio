import type { Metadata } from 'next';
import Link from 'next/link';
import AuthCard, { authLink } from '@/components/admin/AuthCard';
import ForgotPasswordForm from '@/components/admin/ForgotPasswordForm';

export const metadata: Metadata = { title: 'Forgot password', robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Forgot password"
      footer={
        <Link href="/login" className={authLink}>
          ← Back to log in
        </Link>
      }
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
