'use client';

import { useEffect } from 'react';

export default function ErrorPage({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  /** Loads the page's data again, not just the same failed result. */
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="main" className="flex min-h-screen flex-col items-center justify-center gap-6 px-6 text-center">
      <h1 className="text-2xl font-semibold text-slate-100">Something went wrong</h1>
      <p className="max-w-md text-slate-400">The page could not be loaded. Please try again in a moment.</p>
      <button
        type="button"
        onClick={() => retry()}
        className="btn-gradient rounded-full px-6 py-2.5 font-medium text-pure transition hover:brightness-110"
      >
        Try again
      </button>
    </main>
  );
}
