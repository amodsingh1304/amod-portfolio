import Link from 'next/link';

export default function SiteFooter({ name }: { name: string }) {
  return (
    <footer className="border-t border-slate-800 py-8">
      <div className="container-p flex flex-col items-center justify-between gap-4 text-sm text-slate-500 md:flex-row">
        <p>
          © {new Date().getFullYear()} {name}. All rights reserved.
        </p>
        <Link href="/" className="transition-colors hover:text-amber-300">
          Make your own portfolio →
        </Link>
      </div>
    </footer>
  );
}
