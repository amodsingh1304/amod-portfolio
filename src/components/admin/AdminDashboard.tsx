'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import AboutEditor from '@/components/admin/AboutEditor';
import ContactEditor from '@/components/admin/ContactEditor';
import ResumeEditor from '@/components/admin/ResumeEditor';
import SectionEditor from '@/components/admin/SectionEditor';
import SectionsManager from '@/components/admin/SectionsManager';
import {
  UnauthorizedError,
  logoutRequest,
  publishRequest,
  saveContentRequest,
  uploadRequest,
} from '@/components/admin/api';
import type { ContentUpdater, EditorProps } from '@/components/admin/types';
import type { DocumentRef, PortfolioContent } from '@/lib/content/schema';
import { sectionTitle, sectionsInUse } from '@/lib/content/sections';
import { publishProblem } from '@/lib/content/view';
import type { UploadKind } from '@/lib/uploads';

type Tab = { id: string; label: string; render: (props: EditorProps) => ReactNode };

/** Fixed tabs around one tab per section, in the order visitors see them. */
function tabsFor(content: PortfolioContent): Tab[] {
  return [
    { id: 'sections', label: 'Sections', render: (props) => <SectionsManager {...props} /> },
    { id: 'about', label: 'About', render: (props) => <AboutEditor {...props} /> },
    ...sectionsInUse(content).map((section) => ({
      id: `section-${section.id}`,
      label: sectionTitle(section),
      render: (props: EditorProps) => <SectionEditor key={section.id} {...props} section={section} />,
    })),
    { id: 'resume', label: 'Resume', render: (props) => <ResumeEditor {...props} /> },
    { id: 'contact', label: 'Contact', render: (props) => <ContactEditor {...props} /> },
  ];
}

type Notice = { kind: 'success' | 'error' | 'info'; text: string };

type Props = {
  initialContent: PortfolioContent;
  uploadsEnabled: boolean;
  /** The portfolio's address: /username. */
  username: string;
  initialPublished: boolean;
  /** The portfolio's version (its last change time) when the page loaded. */
  initialVersion: string;
};

export default function AdminDashboard({
  initialContent,
  uploadsEnabled,
  username,
  initialPublished,
  initialVersion,
}: Props) {
  const router = useRouter();
  const [content, setContent] = useState(initialContent);
  const [savedContent, setSavedContent] = useState(initialContent);
  const [activeTab, setActiveTab] = useState('about');
  const [saving, setSaving] = useState(false);
  const [published, setPublished] = useState(initialPublished);
  // Sent with every save; the server refuses a save made on top of an older version.
  const version = useRef(initialVersion);
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const headerRef = useRef<HTMLElement>(null);
  // The tab bar sticks just below the header, whose height changes when it wraps on narrow screens.
  const [headerHeight, setHeaderHeight] = useState(0);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const observer = new ResizeObserver(() => setHeaderHeight(header.offsetHeight));
    observer.observe(header);
    return () => observer.disconnect();
  }, []);
  const unsaved = content !== savedContent;

  /** Client-side navigation skips the beforeunload warning, so links away ask here. */
  function confirmLeave(event: { preventDefault(): void }) {
    if (unsaved && !window.confirm('You have unsaved changes. Leave without saving?')) event.preventDefault();
  }

  // Success messages fade out; errors stay until the next action.
  useEffect(() => {
    if (notice?.kind !== 'success') return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  // Warn before leaving with unsaved edits.
  useEffect(() => {
    if (!unsaved) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [unsaved]);

  const handleError = useCallback(
    (error: unknown) => {
      if (error instanceof UnauthorizedError) {
        router.replace('/login');
        return;
      }
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Something went wrong' });
    },
    [router],
  );

  const update: ContentUpdater = useCallback((recipe) => setContent(recipe), []);

  const upload = useCallback(
    async (kind: UploadKind, file: File): Promise<DocumentRef | null> => {
      setNotice({ kind: 'info', text: 'Uploading…' });
      try {
        const uploaded = await uploadRequest(kind, file);
        setNotice({ kind: 'success', text: 'File uploaded. Click Save changes to publish it.' });
        return uploaded;
      } catch (error) {
        handleError(error);
        return null;
      }
    },
    [handleError],
  );

  async function save() {
    setSaving(true);
    setNotice(null);
    try {
      const saved = await saveContentRequest(content, version.current);
      version.current = saved.version;
      setContent(saved.content);
      setSavedContent(saved.content);
      setNotice({ kind: 'success', text: published ? 'Changes saved and published.' : 'Changes saved.' });
    } catch (error) {
      handleError(error);
    } finally {
      setSaving(false);
    }
  }

  async function togglePublished() {
    const next = !published;
    const problem = next ? publishProblem(savedContent) : null;
    if (problem) return setNotice({ kind: 'error', text: problem });
    if (
      next &&
      unsaved &&
      !window.confirm('Publish now? Unsaved changes will not be included until you save.')
    ) {
      return;
    }
    setPublishing(true);
    setNotice(null);
    try {
      version.current = await publishRequest(next);
      setPublished(next);
      setNotice({
        kind: 'success',
        text: next ? `Published at /${username}.` : 'Unpublished. Your portfolio is private again.',
      });
    } catch (error) {
      handleError(error);
    } finally {
      setPublishing(false);
    }
  }

  async function logout() {
    if (unsaved && !window.confirm('You have unsaved changes. Log out anyway?')) return;
    await logoutRequest();
    router.replace('/login');
    router.refresh();
  }

  const tabs = tabsFor(content);
  // A section's tab disappears with the section, for example after a save from another editor.
  const current = tabs.find((tab) => tab.id === activeTab) ?? tabs[0];

  // Arrow keys move between tabs, as the WAI-ARIA tabs pattern expects.
  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const offset = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!offset) return;
    event.preventDefault();
    const next = tabs[(index + offset + tabs.length) % tabs.length].id;
    setActiveTab(next);
    tabRefs.current[next]?.focus();
  }

  const editorProps: EditorProps = { content, update, upload, uploadsEnabled };

  return (
    <div className="min-h-screen">
      <header
        ref={headerRef}
        className="sticky top-0 z-20 border-b border-white/10 bg-canvas/90 backdrop-blur-sm"
      >
        <div className="container-p flex flex-wrap items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-4">
            <h1 className="text-gradient-primary text-2xl font-bold">Dashboard</h1>
            <a
              href={published ? `/${username}` : '/dashboard/preview'}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-slate-400 hover:text-amber-300"
            >
              {published ? 'View portfolio ↗' : 'Preview ↗'}
            </a>
            <Link
              href="/dashboard/account"
              onClick={confirmLeave}
              className="text-sm text-slate-400 hover:text-amber-300"
            >
              Account
            </Link>
          </div>
          <div className="flex items-center gap-3">
            {unsaved && <span className="text-sm text-amber-300">Unsaved changes</span>}
            <button
              type="button"
              onClick={togglePublished}
              disabled={publishing}
              aria-pressed={published}
              className="rounded-lg border border-white/20 px-4 py-2 font-medium text-slate-200 transition hover:bg-white/5 disabled:opacity-50"
            >
              {publishing ? 'Updating…' : published ? 'Unpublish' : 'Publish'}
            </button>
            <button
              type="button"
              onClick={save}
              disabled={saving || !unsaved}
              className="btn-gradient rounded-lg px-4 py-2 font-medium text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? 'Saving…' : 'Save changes'}
            </button>
            <button
              type="button"
              onClick={logout}
              className="rounded-lg border border-red-500/50 px-4 py-2 font-medium text-red-300 transition hover:bg-red-500/10"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <div
        role="status"
        aria-live="polite"
        className={`fixed right-6 top-24 z-30 max-w-md rounded-lg border px-5 py-3 shadow-xl transition ${
          notice ? 'opacity-100' : 'pointer-events-none opacity-0'
        } ${
          notice?.kind === 'error'
            ? 'border-red-500/50 bg-red-950/90 text-red-200'
            : notice?.kind === 'success'
              ? 'border-emerald-500/50 bg-emerald-950/90 text-emerald-200'
              : 'border-slate-600 bg-surface text-slate-200'
        }`}
      >
        {notice?.text}
      </div>

      <main className="container-p py-8">
        {!published && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-950/30 px-5 py-4">
            <p className="text-amber-100">
              Your portfolio is private. Fill it in, save, then publish it to share{' '}
              <span className="font-medium">/{username}</span>. Published portfolios are also listed on the
              Published profiles page.
            </p>
            <button
              type="button"
              onClick={togglePublished}
              disabled={publishing}
              className="rounded-lg border border-amber-400/60 px-4 py-2 text-sm font-medium text-amber-200 transition hover:bg-amber-500/10 disabled:opacity-50"
            >
              Publish now
            </button>
          </div>
        )}
        {published && <ShareLink username={username} />}
        <div
          role="tablist"
          aria-label="Content sections"
          style={{ top: headerHeight }}
          className="sticky z-10 mb-8 flex gap-2 overflow-x-auto rounded-xl md:flex-wrap border border-white/10 bg-surface/95 p-2 shadow-lg backdrop-blur-sm"
        >
          {tabs.map((tab, index) => {
            const selected = tab === current;
            return (
              <button
                key={tab.id}
                ref={(element) => {
                  tabRefs.current[tab.id] = element;
                }}
                type="button"
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(event) => onTabKeyDown(event, index)}
                className={`max-w-[14rem] shrink-0 truncate rounded-lg px-4 py-2 font-medium transition ${
                  selected ? 'btn-gradient text-white shadow-lg' : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <section
          role="tabpanel"
          id={`panel-${current.id}`}
          aria-labelledby={`tab-${current.id}`}
          className="rounded-2xl border border-white/10 bg-canvas/60 p-6"
        >
          {current.render(editorProps)}
        </section>
      </main>
    </div>
  );
}

/** The live address, with a copy button, so it is easy to share. */
function ShareLink({ username }: { username: string }) {
  const [copied, setCopied] = useState(false);
  // The server doesn't know the address the browser used, so it is filled in after loading.
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => '',
  );
  const url = `${origin}/${username}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy your portfolio link:', url);
    }
  }

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-950/20 px-5 py-3">
      <p className="min-w-0 text-sm text-emerald-100">
        Live at{' '}
        <a
          href={`/${username}`}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all font-medium underline"
        >
          {url}
        </a>
      </p>
      <button
        type="button"
        onClick={copy}
        className="rounded-lg border border-emerald-400/50 px-3 py-1.5 text-sm font-medium text-emerald-200 transition hover:bg-emerald-500/10"
      >
        {copied ? 'Copied ✓' : 'Copy link'}
      </button>
    </div>
  );
}
