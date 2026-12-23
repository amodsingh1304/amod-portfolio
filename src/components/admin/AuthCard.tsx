import Link from 'next/link';
import type { ReactNode } from 'react';

export const authButton =
  'btn-gradient sheen shadow-lg shadow-shade/40 w-full rounded-lg py-3 font-semibold text-pure transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50';

export const authLink = 'text-amber-400 transition-colors hover:underline';

/** The centred card used by the account pages: log in, sign up, password reset and settings. */
export default function AuthCard({
  title,
  children,
  footer,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Room for more than a short form. */
  wide?: boolean;
}) {
  return (
    <main id="main" className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <Link
        href="/"
        className="mb-6 inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm text-slate-300 transition-colors hover:bg-white/5 hover:text-amber-300"
      >
        <span aria-hidden="true">←</span> Back to home
      </Link>
      <div
        className={`w-full ${wide ? 'max-w-3xl' : 'max-w-md'} rounded-2xl bg-gradient-to-br from-amber-500/50 via-orange-500/30 to-rose-500/50 p-[1px]`}
      >
        <div className="rounded-2xl bg-canvas/95 p-6 sm:p-8">
          <h1 className="text-gradient-primary mb-6 text-center text-3xl font-bold">{title}</h1>
          {children}
          {footer && <div className="mt-6 space-y-3 text-center">{footer}</div>}
        </div>
      </div>
    </main>
  );
}

/** An error (announced immediately) or a success message (announced politely). */
export function FormAlert({
  tone,
  id,
  children,
}: {
  tone: 'error' | 'success';
  id?: string;
  children: ReactNode;
}) {
  return (
    <p
      id={id}
      role={tone === 'error' ? 'alert' : 'status'}
      className={`rounded-lg border px-4 py-3 ${
        tone === 'error'
          ? 'border-red-500/50 bg-red-950/40 text-red-300'
          : 'border-emerald-500/50 bg-emerald-950/40 text-emerald-200'
      }`}
    >
      {children}
    </p>
  );
}
