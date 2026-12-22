import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Create your portfolio',
  description:
    'Portfolios for engineers, doctors, teachers, freelancers, students and everyone else, at your own address.',
  alternates: { canonical: '/' },
};

const FEATURES = [
  { title: 'Your own address', text: 'Share one link: yoursite.com/your-name.' },
  {
    title: 'Everything in one place',
    text: 'Sections that suit your work, plus your resume and contact details.',
  },
  { title: 'Edit any time', text: 'Change anything in your dashboard and it updates instantly.' },
  { title: 'Get messages', text: 'Visitors reach you through a contact form, without seeing your inbox.' },
];

export default function LandingPage() {
  return (
    <main id="main" className="min-h-screen">
      <header className="container-p flex items-center justify-between py-6">
        <span className="text-gradient-primary text-xl font-bold">Portfolio</span>
        <nav aria-label="Account" className="flex items-center gap-4">
          <Link href="/login" className="text-slate-300 transition hover:text-amber-300">
            Log in
          </Link>
          <Link
            href="/signup"
            className="btn-gradient rounded-full px-5 py-2 font-medium text-white transition hover:brightness-110"
          >
            Sign up
          </Link>
        </nav>
      </header>

      <section className="container-p py-20 text-center md:py-28">
        <h1 className="text-gradient-primary mx-auto max-w-3xl text-4xl font-extrabold leading-tight md:text-5xl lg:text-6xl">
          Create your portfolio in minutes
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-300">
          For engineers, doctors, teachers, freelancers, students and everyone else. Pick what you do, fill in
          your sections, and share your own page.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-4">
          <Link
            href="/signup"
            className="btn-gradient rounded-full px-8 py-3 text-lg font-semibold text-white transition hover:brightness-110"
          >
            Create your portfolio
          </Link>
          <Link
            href="/demo"
            className="rounded-full border border-white/20 px-8 py-3 text-lg font-medium text-slate-200 transition hover:bg-white/5"
          >
            See an example
          </Link>
        </div>
      </section>

      <section aria-label="Features" className="container-p grid gap-6 pb-24 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((feature) => (
          <div key={feature.title} className="rounded-2xl border border-white/10 bg-surface/60 p-6">
            <h2 className="mb-2 text-lg font-semibold text-amber-300">{feature.title}</h2>
            <p className="text-slate-400">{feature.text}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
