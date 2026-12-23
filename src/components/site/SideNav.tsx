'use client';

import Link from 'next/link';
import { useRef } from 'react';
import { CloseIcon, MenuIcon } from '@/components/ui/icons';

export type PublicPage = 'home' | 'portfolios';

const LINKS: { page: PublicPage; href: string; label: string; icon: string }[] = [
  {
    page: 'home',
    href: '/',
    label: 'Home',
    icon: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  },
  {
    page: 'portfolios',
    href: '/portfolios',
    label: 'Published profiles',
    icon: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  },
];

function Icon({ path }: { path: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-6 w-6 shrink-0"
    >
      <path d={path} />
    </svg>
  );
}

const linkColours =
  'text-stone-300 transition-colors hover:bg-white/10 hover:text-white aria-[current=page]:bg-amber-500/15 aria-[current=page]:text-amber-300';

/** The bar down the left side, from tablets up. */
export function SideNav({ current }: { current: PublicPage }) {
  return (
    <nav
      aria-label="Main"
      className="fixed bottom-0 left-0 top-16 z-20 hidden w-24 border-r border-white/10 bg-canvas/90 px-2 py-4 backdrop-blur-md md:block"
    >
      <ul className="space-y-2">
        {LINKS.map(({ page, href, label, icon }) => (
          <li key={page}>
            <Link
              href={href}
              aria-current={page === current ? 'page' : undefined}
              className={`flex flex-col items-center gap-1.5 rounded-xl px-1 py-3 text-center text-xs font-medium leading-tight ${linkColours}`}
            >
              <Icon path={icon} />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** On phones: a button that slides the same links in from the left. */
export function SideNavMenu({ current }: { current: PublicPage }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-haspopup="dialog"
        aria-label="Open menu"
        className="-ml-2 block rounded-full p-2 text-stone-200 transition-colors hover:bg-white/10"
      >
        <MenuIcon className="h-6 w-6" />
      </button>
      <dialog
        ref={dialog}
        aria-label="Menu"
        // The dialog's own box is filled by its content, so a click on it is a click outside.
        onClick={(event) => event.target === event.currentTarget && close()}
        className="side-menu m-0 h-dvh max-h-none w-72 max-w-[85vw] border-r border-white/10 bg-canvas p-0 text-stone-100 backdrop:bg-black/60"
      >
        <div className="h-full p-4">
          <button
            type="button"
            onClick={close}
            aria-label="Close menu"
            className="rounded-full p-2 text-stone-200 transition-colors hover:bg-white/10"
          >
            <CloseIcon className="h-6 w-6" />
          </button>
          <nav aria-label="Main" className="mt-4">
            <ul className="space-y-1">
              {LINKS.map(({ page, href, label, icon }) => (
                <li key={page}>
                  <Link
                    href={href}
                    onClick={close}
                    aria-current={page === current ? 'page' : undefined}
                    className={`flex items-center gap-4 rounded-xl px-4 py-3.5 font-medium ${linkColours}`}
                  >
                    <Icon path={icon} />
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </dialog>
    </div>
  );
}
