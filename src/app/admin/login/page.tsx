import Link from 'next/link';
import LoginForm from '@/components/admin/LoginForm';

export const metadata = { title: 'Log in' };

export default function AdminLoginPage() {
  return (
    <main id="main" className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl bg-gradient-to-br from-amber-500/50 via-orange-500/30 to-rose-500/50 p-[1px]">
        <div className="rounded-2xl bg-canvas/95 p-8">
          <h1 className="text-gradient-primary mb-6 text-center text-3xl font-bold">Admin Login</h1>
          <LoginForm />
          <p className="mt-6 text-center">
            <Link href="/" className="text-amber-400 transition-colors hover:underline">
              ← Back to portfolio
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
