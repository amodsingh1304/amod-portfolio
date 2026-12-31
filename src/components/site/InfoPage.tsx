import type { ReactNode } from 'react';
import PublicShell from '@/components/site/PublicShell';
import type { SitePage } from '@/components/site/SideNav';
import { display } from '@/lib/fonts';

export const infoLink = 'font-medium text-amber-400 hover:underline';

/** A page of plain text or a short form, inside the site's own top bar, side bar and footer. */
export default function InfoPage({
  title,
  intro,
  current,
  children,
}: {
  title: string;
  intro?: ReactNode;
  /** Its button in the side bar, if it has one. */
  current?: SitePage;
  children: ReactNode;
}) {
  return (
    <PublicShell current={current}>
      <main id="main" className="container-p w-full flex-1 py-8 sm:py-12">
        <div className="mx-auto max-w-3xl">
          <h1 className={`${display.className} text-3xl font-bold tracking-tight text-white sm:text-5xl`}>
            {title}
          </h1>
          {intro && <div className="mt-3 text-stone-300 sm:text-lg">{intro}</div>}
          <div className="mt-8 space-y-8 rounded-3xl border border-white/10 bg-surface p-5 leading-relaxed text-stone-300 shadow-lg shadow-shade/15 sm:p-10">
            {children}
          </div>
        </div>
      </main>
    </PublicShell>
  );
}

export function InfoSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-xl font-semibold text-white">{title}</h2>
      <div className="mt-3 space-y-3 [&_li]:mt-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_strong]:font-semibold [&_strong]:text-stone-100 [&_ul]:list-disc [&_ul]:pl-6">
        {children}
      </div>
    </section>
  );
}
