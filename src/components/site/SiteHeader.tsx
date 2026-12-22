'use client';

import { useCallback, useEffect, useState } from 'react';
import { OpenDocumentButton, type ViewableDocument } from '@/components/site/DocumentViewer';
import ImageLightbox from '@/components/site/ImageLightbox';
import { accentAt, gradientButton } from '@/components/site/styles';
import { CloseIcon, MenuIcon } from '@/components/ui/icons';
import type { NavItem } from '@/lib/content/view';

type Props = {
  name: string;
  showName: boolean;
  /** Profile photo URL, or null to show initials. Undefined hides the avatar entirely. */
  logo: string | null | undefined;
  initials: string;
  navItems: NavItem[];
  resume: ViewableDocument | null;
};

function useActiveSection(ids: string[]): string {
  const [active, setActive] = useState('');

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (visible.length === 0) return;
        const best = visible.reduce((a, b) => (a.intersectionRatio > b.intersectionRatio ? a : b));
        setActive(best.target.id);
      },
      { threshold: 0, rootMargin: '-45% 0px -45% 0px' },
    );
    for (const id of ids) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, [ids]);

  return active;
}

/**
 * How wide the window must be for the links to fit in the bar; below that they go in the menu.
 * People choose their own sections, so this depends on how many there are and how long the names.
 */
const LAYOUTS = [
  { fits: 380, minWidth: 768, bar: 'hidden md:flex', menu: 'md:hidden' },
  { fits: 600, minWidth: 1024, bar: 'hidden lg:flex', menu: 'lg:hidden' },
  { fits: 820, minWidth: 1280, bar: 'hidden xl:flex', menu: 'xl:hidden' },
  { fits: Infinity, minWidth: Infinity, bar: 'hidden', menu: '' },
] as const;

function layoutFor(items: NavItem[]) {
  const width = items.reduce((total, item) => total + item.label.length * 8 + 28, 0);
  return LAYOUTS.find(({ fits }) => width <= fits)!;
}

export default function SiteHeader({ name, showName, logo, initials, navItems, resume }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [sectionIds] = useState(() => navItems.map((item) => item.id));
  const activeSection = useActiveSection(sectionIds);
  const layout = layoutFor(navItems);
  const closePhoto = useCallback(() => setPhotoOpen(false), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => event.key === 'Escape' && closeMenu();
    const onResize = () => window.innerWidth >= layout.minWidth && closeMenu();
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [menuOpen, closeMenu, layout.minWidth]);

  const linkClass = (id: string, index: number) => {
    const accent = accentAt(index);
    return activeSection === id ? accent.text : `text-slate-400 ${accent.hover}`;
  };

  const actions = (className = '') =>
    resume && (
      <OpenDocumentButton document={resume} className={`${gradientButton} ${className}`}>
        Resume
      </OpenDocumentButton>
    );

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-canvas/85 shadow-lg shadow-black/30 backdrop-blur-sm">
        <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500" />
        <div className="container-p relative">
          <nav aria-label="Main" className="flex h-16 items-center justify-between gap-4 md:h-20">
            {/* min-w-0 lets the name shrink and truncate instead of wrapping onto several lines. */}
            <div className="flex min-w-0 items-center gap-2.5">
              {logo !== undefined &&
                (logo ? (
                  <button
                    type="button"
                    onClick={() => setPhotoOpen(true)}
                    aria-haspopup="dialog"
                    aria-label={`View ${name}'s photo`}
                    className="group shrink-0 rounded-full"
                  >
                    <img
                      src={logo}
                      alt=""
                      className="h-10 w-10 rounded-full object-cover ring-2 ring-amber-500/40 transition-transform group-hover:scale-105 md:h-12 md:w-12"
                    />
                  </button>
                ) : (
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 text-sm font-bold text-white shadow-lg shadow-amber-500/20 md:h-12 md:w-12 md:text-base"
                  >
                    {initials}
                  </span>
                ))}
              {showName && (
                <a
                  href="#"
                  title={name}
                  className="text-gradient-primary truncate whitespace-nowrap text-lg font-bold tracking-tight md:text-xl"
                >
                  {name}
                </a>
              )}
            </div>

            <div className={`items-center gap-7 ${layout.bar}`}>
              <ul className="flex items-center gap-7 whitespace-nowrap text-sm font-medium">
                {navItems.map((item, index) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      aria-current={activeSection === item.id ? 'location' : undefined}
                      className={`group relative py-1 transition-colors ${linkClass(item.id, index)}`}
                    >
                      {item.label}
                      <span
                        className={`absolute -bottom-1 left-0 right-0 h-0.5 origin-left rounded-full transition-transform duration-300 ${accentAt(index).underline} ${
                          activeSection === item.id ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                        }`}
                      />
                    </a>
                  </li>
                ))}
              </ul>
              {actions()}
            </div>

            {/* Small screens get just the menu button; the buttons move into the menu so the name has room. */}
            <div className={`flex shrink-0 items-center gap-3 ${layout.menu}`}>
              <div className="hidden items-center gap-3 sm:flex">{actions()}</div>
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-expanded={menuOpen}
                aria-controls="mobile-menu"
                aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                className="-mr-1 rounded-md p-2 text-slate-200 transition-colors hover:bg-white/5"
              >
                {menuOpen ? <CloseIcon className="h-6 w-6" /> : <MenuIcon className="h-6 w-6" />}
              </button>
            </div>
          </nav>
        </div>
      </header>

      {menuOpen && (
        <div
          id="mobile-menu"
          className={`fixed inset-x-0 top-16 z-40 max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-white/10 bg-canvas/95 px-4 pb-5 pt-2 shadow-xl shadow-black/40 backdrop-blur-sm md:top-20 md:max-h-[calc(100dvh-5rem)] ${layout.menu}`}
        >
          <ul className="flex flex-col text-base font-medium">
            {navItems.map((item, index) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  onClick={closeMenu}
                  aria-current={activeSection === item.id ? 'location' : undefined}
                  className={`block py-3 transition-colors ${linkClass(item.id, index)}`}
                >
                  {item.label}
                  {activeSection === item.id && (
                    <span
                      className={`ml-2 inline-block h-0.5 w-6 rounded-full align-middle ${accentAt(index).underline}`}
                    />
                  )}
                </a>
              </li>
            ))}
          </ul>
          {resume && (
            <div className="mt-3 grid border-t border-white/10 pt-4 sm:hidden">
              {actions('py-2.5 text-center')}
            </div>
          )}
        </div>
      )}

      {photoOpen && logo && <ImageLightbox src={logo} alt={name} onClose={closePhoto} />}
    </>
  );
}
