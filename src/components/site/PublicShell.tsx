import type { ReactNode } from 'react';
import PublicHeader from '@/components/site/PublicHeader';
import { hasSessionCookie } from '@/lib/supabase/auth';
import { SideNav, type SitePage } from '@/components/site/SideNav';

/** What the site's own pages share: the top bar, the side bar and the footer. */
export default async function PublicShell({ current, children }: { current: SitePage; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader current={current} />
      <SideNav current={current} signedIn={await hasSessionCookie()} />
      <div className="flex flex-1 flex-col md:pl-24">
        {children}
        <footer className="border-t border-white/10">
          <p className="container-p py-6 text-sm text-stone-400">© {new Date().getFullYear()} Portfolio</p>
        </footer>
      </div>
    </div>
  );
}
