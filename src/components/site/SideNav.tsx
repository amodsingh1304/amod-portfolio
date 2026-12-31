'use client';

import Link from 'next/link';
import { useRef, type CSSProperties, type MouseEvent } from 'react';
import InstallButton from '@/components/site/InstallButton';
import { useUnread } from '@/components/messages/unread';
import { CloseIcon, MenuIcon } from '@/components/ui/icons';

export type SitePage = 'home' | 'about' | 'portfolios' | 'dashboard' | 'messages' | 'contact';

type Props = {
  /** Left out on pages that are not in the bar. */
  current?: SitePage;
  /** Adds the links to the dashboard and the inbox. */
  signedIn: boolean;
  /** Runs before leaving, for example to ask about unsaved changes. */
  onLeave?: (event: MouseEvent) => void;
};

const LINKS: { page: SitePage; href: string; label: string; icon: string }[] = [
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
  {
    page: 'dashboard',
    href: '/dashboard',
    label: 'Dashboard',
    icon: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  },
  {
    page: 'messages',
    href: '/dashboard/messages',
    label: 'Inbox',
    icon: 'M3 6h18v12H3zM3 7l9 7 9-7',
  },
  {
    page: 'contact',
    href: '/contact',
    label: 'Contact us',
    icon: 'M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z',
  },
  {
    page: 'about',
    href: '/about',
    label: 'How it works',
    icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.5v.1',
  },
];

const linksFor = (signedIn: boolean) =>
  LINKS.filter(({ page }) => signedIn || !['dashboard', 'messages'].includes(page));

/** The number of conversations with something new. */
function Unread({ count, className = '' }: { count: number; className?: string }) {
  if (count === 0) return null;
  return (
    <span
      className={`flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-bold text-pure ${className}`}
    >
      {count > 99 ? '99+' : count}
      <span className="sr-only"> unread</span>
    </span>
  );
}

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

/** The bar down the left side, from tablets up. */
export function SideNav({
  current,
  signedIn,
  onLeave,
  top = '4rem',
}: Props & {
  /** The height of the bar above it. */
  top?: CSSProperties['top'];
}) {
  const unread = useUnread(signedIn);
  return (
    <nav
      aria-label="Main"
      style={{ top }}
      className="fixed bottom-0 left-0 z-20 hidden w-24 border-r border-white/10 bg-canvas/90 px-2 py-5 shadow-lg shadow-shade/15 backdrop-blur-md md:block"
    >
      <ul className="space-y-4">
        {linksFor(signedIn).map(({ page, href, label, icon }) => (
          <li key={page}>
            <Link
              href={href}
              aria-current={page === current ? 'page' : undefined}
              onClick={page === current ? undefined : onLeave}
              className="group flex flex-col items-center gap-1.5 rounded-xl py-1 text-center text-xs font-medium leading-tight text-stone-300 transition-colors hover:text-amber-300 aria-[current=page]:font-semibold aria-[current=page]:text-amber-300"
            >
              <span
                className={`relative flex h-11 w-14 items-center justify-center rounded-2xl transition duration-300 ${
                  page === current ? 'gloss text-pure' : 'group-hover:bg-amber-500/10'
                }`}
              >
                <Icon path={icon} />
                {page === 'messages' && <Unread count={unread} className="absolute -right-1 -top-1" />}
              </span>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** On phones: a button that slides the same links in from the left. */
export function SideNavMenu({ current, signedIn, onLeave }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const unread = useUnread(signedIn);
  const close = () => dialog.current?.close();

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-haspopup="dialog"
        aria-label="Open menu"
        className="relative -ml-2 block rounded-full p-2 outline-pure transition-colors hover:bg-pure/15"
      >
        <MenuIcon className="h-6 w-6" />
        <Unread count={unread} className="absolute right-0 top-0 scale-75" />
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
            <ul className="space-y-2">
              {linksFor(signedIn).map(({ page, href, label, icon }) => (
                <li key={page}>
                  <Link
                    href={href}
                    onClick={(event) => {
                      if (page !== current) onLeave?.(event);
                      close();
                    }}
                    aria-current={page === current ? 'page' : undefined}
                    className={`flex items-center gap-4 rounded-xl px-4 py-3.5 font-medium transition-colors ${
                      page === current
                        ? 'gloss text-pure'
                        : 'text-stone-300 hover:bg-amber-500/10 hover:text-amber-300'
                    }`}
                  >
                    <Icon path={icon} />
                    {label}
                    {page === 'messages' && <Unread count={unread} className="ml-auto" />}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <InstallButton
            className="mt-6 w-full px-4"
            linkToSteps
            onLeave={(event) => {
              onLeave?.(event);
              close();
            }}
          />
        </div>
      </dialog>
    </div>
  );
}
