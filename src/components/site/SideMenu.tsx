'use client';

import { useState } from 'react';
import { useActiveSection } from '@/components/site/useActiveSection';
import type { NavItem } from '@/lib/content/view';

/** The links beside a portfolio in the Side profile design, with the section on screen marked. */
export default function SideMenu({ items }: { items: NavItem[] }) {
  const [ids] = useState(() => items.map((item) => item.id));
  const active = useActiveSection(ids);
  return (
    <nav aria-label="Sections" className="hidden border-t border-slate-800 px-4 py-5 xl:block">
      <ul className="space-y-1">
        {items.map(({ id, label }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={active === id ? 'location' : undefined}
              className="block break-words rounded-lg border-l-2 border-transparent px-4 py-2 font-medium text-slate-400 transition-colors hover:bg-amber-500/10 hover:text-amber-300 aria-[current]:border-amber-500 aria-[current]:bg-amber-500/10 aria-[current]:text-amber-300"
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
