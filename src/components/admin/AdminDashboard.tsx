'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import AboutEditor from '@/components/admin/AboutEditor';
import ContactEditor from '@/components/admin/ContactEditor';
import DesignEditor from '@/components/admin/DesignEditor';
import NextSteps from '@/components/admin/NextSteps';
import ResumeBanner from '@/components/admin/ResumeBanner';
import ResumeEditor from '@/components/admin/ResumeEditor';
import SettingsPanel from '@/components/admin/SettingsPanel';
import SectionEditor from '@/components/admin/SectionEditor';
import SectionsManager from '@/components/admin/SectionsManager';
import TabIcon, { type TabIconName } from '@/components/admin/TabIcon';
import {
  UnauthorizedError,
  logoutRequest,
  publishRequest,
  saveContentRequest,
  uploadRequest,
} from '@/components/admin/api';
import { clearDraft, moveDraft, readDraft, writeDraft, type Draft } from '@/components/admin/drafts';
import { useResumeFill } from '@/components/admin/useResumeFill';
import { useOrigin } from '@/components/admin/useOrigin';
import type { ContentUpdater, EditorProps } from '@/components/admin/types';
import Logo from '@/components/site/Logo';
import { SideNav, SideNavMenu } from '@/components/site/SideNav';
import type { DocumentRef, PortfolioContent } from '@/lib/content/schema';
import { stepsFor } from '@/lib/content/progress';
import { sectionTitle, sectionsInUse } from '@/lib/content/sections';
import { publishProblem } from '@/lib/content/view';
import { display } from '@/lib/fonts';
import type { UploadKind } from '@/lib/uploads';

type Tab = { id: string; label: string; icon: TabIconName; render: (props: EditorProps) => ReactNode };

/** Fixed tabs around one tab per section, in the order visitors see them. */
function tabsFor(content: PortfolioContent, email: string, settings: ReactNode): Tab[] {
  return [
    {
      id: 'sections',
      label: 'Sections',
      icon: 'sections',
      render: (props) => <SectionsManager {...props} />,
    },
    { id: 'design', label: 'Design', icon: 'design', render: (props) => <DesignEditor {...props} /> },
    { id: 'about', label: 'About', icon: 'about', render: (props) => <AboutEditor {...props} /> },
    ...sectionsInUse(content).map((section) => ({
      id: `section-${section.id}`,
      label: sectionTitle(section),
      icon: section.kind,
      render: (props: EditorProps) => <SectionEditor key={section.id} {...props} section={section} />,
    })),
    { id: 'resume', label: 'Resume', icon: 'resume', render: (props) => <ResumeEditor {...props} /> },
    {
      id: 'contact',
      label: 'Contact',
      icon: 'contact',
      render: (props) => <ContactEditor {...props} loginEmail={email} />,
    },
    { id: 'settings', label: 'Settings', icon: 'settings', render: () => settings },
  ];
}

const barLink =
  'whitespace-nowrap rounded-full px-2 py-1.5 text-sm font-medium text-pure/90 outline-pure transition-colors hover:bg-pure/15 hover:text-pure sm:px-3';

type Notice = { kind: 'success' | 'error' | 'info'; text: string; logIn?: boolean };

type Props = {
  initialContent: PortfolioContent;
  uploadsEnabled: boolean;
  resumeFillEnabled: boolean;
  /** The address the owner logs in with. */
  email: string;
  /** The portfolio's address when the page loaded: /username. */
  initialUsername: string;
  initialPublished: boolean;
  /** The portfolio's version (its last change time) when the page loaded. */
  initialVersion: string;
  initialTab?: string;
};

export default function AdminDashboard({
  initialContent,
  uploadsEnabled,
  resumeFillEnabled,
  email,
  initialUsername,
  initialPublished,
  initialVersion,
  initialTab = 'about',
}: Props) {
  const router = useRouter();
  const [content, setContent] = useState(initialContent);
  const [savedContent, setSavedContent] = useState(initialContent);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [username, setUsername] = useState(initialUsername);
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
    if (content === savedContent) return;
    const timer = setTimeout(() => writeDraft(username, content, version.current), 600);
    return () => clearTimeout(timer);
  }, [content, savedContent, username]);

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

  const resumeFill = useResumeFill({ content, update, upload, onError: handleError });

  async function save() {
    setSaving(true);
    setNotice(null);
    try {
      const saved = await saveContentRequest(content, version.current);
      version.current = saved.version;
      // Keep anything typed while the save was on its way; it stays unsaved until the next one.
      setContent((latest) => (latest === content ? saved.content : latest));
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
      version.current = await publishRequest(next, version.current);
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

  function onUsernameChange(next: string, nextVersion: string) {
    moveDraft(username, next, version.current, nextVersion);
    // Changing the address counts as a change to the portfolio, so the next save starts from it.
    version.current = nextVersion;
    setUsername(next);
  }

  const tabs = tabsFor(
    content,
    email,
    <SettingsPanel
      email={email}
      username={username}
      getVersion={() => version.current}
      onUsernameChange={onUsernameChange}
    />,
  );
  // A section's tab disappears with the section, for example after a save from another editor.
  const current = tabs.find((tab) => tab.id === activeTab) ?? tabs[0];

  /** Opens a tab at its top, also when the last one was scrolled far down. */
  function showTab(id: string) {
    setActiveTab(id);
    // In the sideways row, a tab at the edge moves fully into view.
    tabRefs.current[id]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const top = tabsRef.current?.getBoundingClientRect().top ?? 0;
    if (top < headerHeight) tabsRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  // Arrow keys move between tabs, as the WAI-ARIA tabs pattern expects.
  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const offset = ['ArrowRight', 'ArrowDown'].includes(event.key)
      ? 1
      : ['ArrowLeft', 'ArrowUp'].includes(event.key)
        ? -1
        : 0;
    if (!offset) return;
    event.preventDefault();
    const next = tabs[(index + offset + tabs.length) % tabs.length].id;
    showTab(next);
    tabRefs.current[next]?.focus();
  }

  function openTab(id: string) {
    setActiveTab(id);
    tabRefs.current[id]?.focus({ preventScroll: true });
    tabsRef.current?.scrollIntoView({ block: 'start' });
  }

  // The Resume tab shows the same, so the banner is for the others.
  const showResumeBanner =
    resumeFillEnabled &&
    uploadsEnabled &&
    current.id !== 'resume' &&
    (resumeFill.reading || resumeFill.reviewing || stepsFor(content).some((step) => !step.done));
  const editorProps: EditorProps = {
    content,
    update,
    upload,
    uploadsEnabled,
    resumeFill: resumeFillEnabled ? resumeFill : null,
  };

  return (
    <div className="min-h-screen md:pl-24">
      <header ref={headerRef} className="gloss-bar sticky top-0 z-20 text-pure md:-ml-24">
        <div className="mx-auto flex max-w-[96rem] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-6">
          <div className="flex w-full items-center gap-2 sm:w-auto sm:gap-4">
            <SideNavMenu current="dashboard" signedIn onLeave={confirmLeave} />
            <Link
              href="/"
              onClick={confirmLeave}
              aria-label="Home page"
              className="shrink-0 rounded-lg outline-pure transition-opacity hover:opacity-80"
            >
              <Logo className="h-8 w-8" />
            </Link>
            <h1
              className={`${display.className} mr-auto text-xl font-bold tracking-tight min-[360px]:text-2xl sm:mr-2`}
            >
              Dashboard
            </h1>
            <a
              href={published ? `/${username}` : '/dashboard/preview'}
              target="_blank"
              rel="noopener noreferrer"
              className={barLink}
            >
              {published ? 'View' : 'Preview'}
              {published && <span className="max-lg:sr-only"> portfolio</span>} ↗
            </a>
          </div>
          <div className="flex w-full items-center gap-2 whitespace-nowrap text-sm sm:ml-auto sm:w-auto lg:gap-3 lg:text-base">
            {unsaved && (
              <span className="hidden items-center gap-2 text-sm lg:flex">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-yellow-300" />
                Unsaved changes
              </span>
            )}
            <button
              type="button"
              onClick={logout}
              className="order-3 rounded-full px-3 py-2 font-medium outline-pure transition-colors hover:bg-pure/15 sm:order-none lg:px-4"
            >
              Log out
            </button>
            <button
              type="button"
              onClick={togglePublished}
              disabled={publishing || saving}
              aria-pressed={published}
              className="rounded-full border border-pure/50 px-4 py-2 font-medium outline-pure transition-colors hover:border-pure hover:bg-pure/10 disabled:opacity-60 lg:px-5"
            >
              {publishing ? 'Updating…' : published ? 'Unpublish' : 'Publish'}
            </button>
            <button
              type="button"
              onClick={save}
              disabled={saving || publishing || !unsaved}
              className="flex-1 rounded-full bg-pure px-4 py-2 font-semibold text-amber-500 outline-pure transition hover:shadow-lg disabled:cursor-not-allowed disabled:bg-pure/20 disabled:text-pure disabled:shadow-none sm:flex-none lg:px-6"
            >
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </div>
      </header>
      <SideNav current="dashboard" signedIn onLeave={confirmLeave} top={headerHeight} />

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

      <main className="mx-auto max-w-[96rem] px-4 py-6 sm:px-6 lg:py-8">
        {draft && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/40 bg-sky-950/40 px-5 py-4">
            <p className="text-sky-100">
              You have changes from {new Date(draft.savedAt).toLocaleString()} that were not saved.
              {draft.version !== initialVersion &&
                ' Your portfolio was saved again after that, so restoring them brings back the older text.'}
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={restoreDraft}
                className="rounded-full bg-sky-500 px-4 py-2 text-sm font-semibold text-pure transition hover:bg-sky-400"
              >
                Restore them
              </button>
              <button
                type="button"
                onClick={discardDraft}
                className="rounded-full border border-sky-400/50 px-4 py-2 text-sm font-medium text-sky-100 transition hover:bg-sky-500/10"
              >
                Discard
              </button>
            </div>
          </div>
        )}
        {!published && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-950/30 px-5 py-4">
            <p className="text-amber-100">
              Your portfolio is private. Fill it in, save, then publish it to share{' '}
              <span className="font-medium">/{username}</span>. Published portfolios are also listed on the
              Published profiles page.
            </p>
            <button
              type="button"
              onClick={togglePublished}
              disabled={publishing || saving}
              className="rounded-full border border-amber-400/60 px-4 py-2 text-sm font-medium text-amber-200 transition hover:bg-amber-500/10 disabled:opacity-50"
            >
              Publish now
            </button>
          </div>
        )}
        {published && <ShareLink username={username} />}
        {showResumeBanner && (
          <ResumeBanner
            fill={resumeFill}
            hasResume={Boolean(content.resume.url)}
            onOpen={() => openTab('resume')}
          />
        )}
        <NextSteps content={content} onOpen={openTab} />
        <div
          ref={tabsRef}
          style={{ scrollMarginTop: headerHeight, '--bar': `${headerHeight}px` } as CSSProperties}
          className="lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start lg:gap-8"
        >
          {/* A row that slides sideways on phones and tablets, a menu down the side on computers. */}
          <div
            role="tablist"
            aria-label="Content sections"
            className="thin-scrollbar sticky top-[calc(var(--bar)+0.5rem)] z-10 mb-6 flex gap-1.5 overflow-x-auto rounded-2xl border border-white/10 bg-surface/95 p-2 shadow-lg shadow-shade/20 backdrop-blur-sm lg:top-[calc(var(--bar)+1.5rem)] lg:mb-0 lg:max-h-[calc(100dvh-var(--bar)-3rem)] lg:flex-col lg:overflow-y-auto lg:p-3"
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
                  onClick={() => showTab(tab.id)}
                  onKeyDown={(event) => onTabKeyDown(event, index)}
                  className={`flex max-w-[14rem] shrink-0 items-center gap-3 rounded-xl px-4 py-2.5 text-left font-medium transition-colors ${
                    selected ? 'gloss text-pure' : 'text-slate-300 hover:bg-amber-500/10 hover:text-amber-300'
                  }`}
                >
                  <TabIcon name={tab.icon} className="hidden h-5 w-5 shrink-0 sm:block" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <section
            role="tabpanel"
            id={`panel-${current.id}`}
            aria-labelledby={`tab-${current.id}`}
            className="min-w-0"
          >
            {current.render(editorProps)}
          </section>
        </div>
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
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-surface px-5 py-3 shadow-md shadow-shade/15">
      <p className="min-w-0 text-sm text-slate-300">
        <span className="mr-3 inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-3 py-1 font-semibold text-emerald-300">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-500" />
          Live
        </span>
        <a
          href={`/${username}`}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all font-medium text-amber-300 hover:underline"
        >
          {url}
        </a>
      </p>
      <button
        type="button"
        onClick={copy}
        className="rounded-full border border-amber-500/40 px-4 py-1.5 text-sm font-medium text-amber-300 transition-colors hover:bg-amber-500/10"
      >
        {copied ? 'Copied ✓' : 'Copy link'}
      </button>
    </div>
  );
}
