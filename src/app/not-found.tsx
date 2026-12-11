import Link from 'next/link';

export const metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <main id="main" className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      <p className="text-gradient-primary text-6xl font-extrabold">404</p>
      <h1 className="text-2xl font-semibold text-slate-100">This page doesn&apos;t exist</h1>
      <Link
        href="/"
        className="btn-gradient rounded-full px-6 py-2.5 font-medium text-white transition hover:brightness-110"
      >
        Back to the portfolio
      </Link>
    </main>
  );
}
