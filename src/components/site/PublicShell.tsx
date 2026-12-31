import Link from 'next/link';
import type { ReactNode } from 'react';
import PublicHeader from '@/components/site/PublicHeader';
import { hasSessionCookie } from '@/lib/supabase/auth';
import { SideNav, type SitePage } from '@/components/site/SideNav';

const HELP_LINKS = [
  ['/about', 'About'],
  ['/privacy', 'Privacy'],
  ['/delete-account', 'Delete account'],
  ['/contact', 'Contact us'],
  ['/report', 'Report a problem'],
] as const;

/** What the site's own pages share: the top bar, the side bar and the footer. */
export default async function PublicShell({
  current,
  children,
}: {
  current?: SitePage;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader current={current} />
      <SideNav current={current} signedIn={await hasSessionCookie()} />
      <div className="flex flex-1 flex-col md:pl-24">
        {children}
        <footer className="border-t border-white/10">
          <div className="container-p flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-6 text-sm text-stone-400">
            <p>© {new Date().getFullYear()} Portfolio</p>
            <nav aria-label="Help" className="flex flex-wrap gap-x-6 gap-y-2">
              {HELP_LINKS.map(([href, label]) => (
                <Link key={href} href={href} className="transition-colors hover:text-amber-300">
                  {label}
                </Link>
              ))}
            </nav>
          </div>
        </footer>
      </div>
    </div>
  );
}
