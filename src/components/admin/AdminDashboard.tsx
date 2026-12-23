'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import AboutEditor from '@/components/admin/AboutEditor';
import ContactEditor from '@/components/admin/ContactEditor';
import DesignEditor from '@/components/admin/DesignEditor';
import NextSteps from '@/components/admin/NextSteps';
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
import { clearDraft, readDraft, writeDraft, type Draft } from '@/components/admin/drafts';
import { useOrigin } from '@/components/admin/useOrigin';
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
    { id: 'design', label: 'Design', render: (props) => <DesignEditor {...props} /> },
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

type Notice = { kind: 'success' | 'error' | 'info'; text: string; logIn?: boolean };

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
  // Edits left unsaved last time, until the owner restores or discards them.
  const [draft, setDraft] = useState<Draft | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const tabsRef = useRef<HTMLDivElement>(null);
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

  // Only the browser has the draft, so it is looked up once the page has loaded.
  useEffect(() => {
    const timer = setTimeout(() => setDraft(readDraft(username)), 0);
    return () => clearTimeout(timer);
  }, [username]);

  // Keep a safety copy of unsaved edits, shortly after the typing stops.
  useEffect(() => {
    if (!unsaved) return;
    const timer = setTimeout(() => writeDraft(username, content, version.current), 600);
    return () => clearTimeout(timer);
  }, [unsaved, content, username]);

  function restoreDraft() {
    if (draft) setContent(draft.content);
    setDraft(null);
  }

  function discardDraft() {
    if (!unsaved) clearDraft(username);
    setDraft(null);
  }

  // Warn before leaving with unsaved edits.
  useEffect(() => {
    if (!unsaved) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [unsaved]);

  const handleError = useCallback((error: unknown) => {
    if (error instanceof UnauthorizedError) {
      // Stay here: leaving would throw away whatever is not saved yet.
      setNotice({
        kind: 'error',
        text: 'Your login has ended, but your changes are still here. Log in in a new tab, then come back and try again.',
        logIn: true,
      });
      return;
    }
    setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Something went wrong' });
  }, []);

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
      clearDraft(username);
      setDraft(null);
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
    clearDraft(username);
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

  function openTab(id: string) {
    setActiveTab(id);
    tabRefs.current[id]?.focus({ preventScroll: true });
    tabsRef.current?.scrollIntoView({ block: 'start' });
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
        {notice?.logIn && (
          <a
            href="/login"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 block font-semibold text-white underline"
          >
            Log in ↗
          </a>
        )}
      </div>

      <main className="container-p py-8">
        {draft && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-500/40 bg-sky-950/40 px-5 py-4">
            <p className="text-sky-100">
              You have changes from {new Date(draft.savedAt).toLocaleString()} that were not saved.
              {draft.version !== initialVersion &&
                ' Your portfolio was saved again after that, so restoring them brings back the older text.'}
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={restoreDraft}
                className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
              >
                Restore them
              </button>
              <button
                type="button"
                onClick={discardDraft}
                className="rounded-lg border border-sky-400/50 px-4 py-2 text-sm font-medium text-sky-100 transition hover:bg-sky-500/10"
              >
                Discard
              </button>
            </div>
          </div>
        )}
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
        <NextSteps content={content} onOpen={openTab} />
        <div
          ref={tabsRef}
          role="tablist"
          aria-label="Content sections"
          style={{ top: headerHeight, scrollMarginTop: headerHeight }}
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
  const origin = useOrigin();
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
