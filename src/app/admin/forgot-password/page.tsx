import Link from 'next/link';
import AuthCard, { authLink } from '@/components/admin/AuthCard';
import ForgotPasswordForm from '@/components/admin/ForgotPasswordForm';

export const metadata = { title: 'Forgot password' };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Forgot password"
      footer={
        <Link href="/admin/login" className={authLink}>
          ← Back to log in
        </Link>
      }
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
