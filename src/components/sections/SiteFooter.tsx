import Link from 'next/link';

export default function SiteFooter({ name, username }: { name: string; username: string }) {
  return (
    <footer className="border-t border-slate-800 py-8">
      <div className="container-p flex flex-col items-center justify-between gap-4 text-sm text-slate-500 md:flex-row">
        <p>
          © {new Date().getFullYear()} {name}. All rights reserved.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
          <Link
            href={`/report?profile=${username}`}
            prefetch={false}
            rel="nofollow"
            className="transition-colors hover:text-amber-300"
          >
            Report this profile
          </Link>
          <Link href="/privacy" prefetch={false} className="transition-colors hover:text-amber-300">
            Privacy
          </Link>
          <Link href="/" className="transition-colors hover:text-amber-300">
            Make your own portfolio →
          </Link>
        </div>
      </div>
    </footer>
  );
}
