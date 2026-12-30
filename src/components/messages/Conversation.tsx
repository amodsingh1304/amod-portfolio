'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { postJson } from '@/components/admin/api';
import { FormAlert } from '@/components/admin/AuthCard';
import { inputClass } from '@/components/admin/fields';
import Avatar from '@/components/messages/Avatar';
import LocalTime from '@/components/messages/LocalTime';
import MessageForm from '@/components/messages/MessageForm';
import { refreshUnread } from '@/components/messages/unread';
import { ReplyIcon, TrashIcon } from '@/components/ui/icons';
import { MESSAGE_LIMITS } from '@/lib/constants';
import type { Message, Person, Quote } from '@/lib/messages';

const action =
  'rounded-full px-3 py-1.5 text-sm font-medium text-stone-300 transition-colors hover:bg-amber-500/10 hover:text-amber-300 disabled:opacity-50';

/** Beside a message. Quiet until needed; screens without a mouse always show it. */
const messageAction =
  'rounded-full p-1.5 text-stone-400 transition disabled:opacity-50 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:focus-visible:opacity-100 [@media(hover:hover)]:group-hover:opacity-100';

/** Brings a quoted message into view, if it is on the page, and lights it up for a moment. */
function showMessage(id: number) {
  const message = document.getElementById(`message-${id}`);
  if (!message) return;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  message.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
  message.animate([{ backgroundColor: 'rgb(63 102 234 / 0.25)' }, { backgroundColor: 'transparent' }], 1500);
}

/** The top of the right-hand side: who it is with, and the way back on phones. */
function PersonBar({ person, children }: { person: Person; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-white/10 p-3 sm:p-4">
      <Link
        href="/dashboard/messages"
        aria-label="Back to inbox"
        className="rounded-full p-2 text-xl leading-none text-stone-200 hover:bg-amber-500/10 lg:hidden"
      >
        ←
      </Link>
      <Avatar person={person} />
      {/* Wide enough for a name: on phones the buttons then go to a line of their own. */}
      <div className="min-w-40 flex-1">
        <h2 className="truncate text-lg font-semibold text-white">{person.name}</h2>
        {person.published && (
          <a
            href={`/${person.username}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-amber-400 hover:underline"
          >
            View portfolio
          </a>
        )}
      </div>
      {children}
    </div>
  );
}

export default function Conversation({
  id,
  person,
  blocked,
  messages,
  olderHref,
}: {
  id: string;
  person: Person;
  blocked: boolean;
  messages: Message[];
  /** Shows more of the conversation, when there is more. */
  olderHref: string | null;
}) {
  const router = useRouter();
  const list = useRef<HTMLDivElement>(null);
  const [reporting, setReporting] = useState(false);
  const [replyTo, setReplyTo] = useState<Quote | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);
  const lastId = messages.at(-1)?.id ?? 0;

  // Newest message in view, and counted as read.
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
    void postJson('/api/messages/read', { conversation: id, upTo: lastId }).then(refreshUnread);
  }, [id, lastId]);

  // Coming back to the page shows what has arrived meanwhile.
  useEffect(() => {
    const refresh = () => document.visibilityState === 'visible' && router.refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [router]);

  async function toggleBlock() {
    if (!blocked && !window.confirm(`Block ${person.name}? You will not be able to message each other.`))
      return;
    setBusy(true);
    const result = await postJson('/api/messages/block', { conversation: id, blocked: !blocked });
    setBusy(false);
    setNotice(result.ok ? null : { tone: 'error', text: result.error });
    if (result.ok) router.refresh();
  }

  async function remove(message: number, mine: boolean) {
    const effect = mine
      ? 'It will be removed for both of you.'
      : `It will be removed from your inbox only. ${person.name} will still see it.`;
    if (!window.confirm(`Delete this message? ${effect}`)) return;
    setBusy(true);
    const result = await postJson('/api/messages', { conversation: id, message }, { method: 'DELETE' });
    setBusy(false);
    setNotice(result.ok ? null : { tone: 'error', text: result.error });
    if (replyTo?.id === message) setReplyTo(null);
    // Already gone, for example deleted in another tab: show the conversation as it is now.
    if (result.ok || result.status === 404) router.refresh();
  }

  async function report(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const details = new FormData(event.currentTarget).get('details');
    setBusy(true);
    const result = await postJson('/api/messages/report', { conversation: id, details });
    setBusy(false);
    if (!result.ok) return setNotice({ tone: 'error', text: result.error });
    setReporting(false);
    setNotice({ tone: 'success', text: 'Thank you. We have received your report.' });
  }

  return (
    <section aria-label={`Conversation with ${person.name}`}>
      <PersonBar person={person}>
        <div className="ml-auto flex">
          <button type="button" onClick={toggleBlock} disabled={busy} className={action}>
            {blocked ? 'Unblock' : 'Block'}
          </button>
          <button
            type="button"
            onClick={() => setReporting((open) => !open)}
            aria-expanded={reporting}
            className={action}
          >
            Report
          </button>
        </div>
      </PersonBar>

      {(notice || reporting) && (
        <div className="space-y-3 border-b border-white/10 p-4 sm:p-5">
          {notice && <FormAlert tone={notice.tone}>{notice.text}</FormAlert>}
          {reporting && (
            <form onSubmit={report} className="space-y-3">
              <label htmlFor="report-conversation" className="block font-medium text-stone-200">
                What is wrong?
              </label>
              <textarea
                id="report-conversation"
                name="details"
                required
                rows={3}
                maxLength={MESSAGE_LIMITS.body}
                className={inputClass}
              />
              <p className="text-sm text-stone-400">
                We will receive the last {MESSAGE_LIMITS.reported} messages of this conversation.{' '}
                {person.name} is not told.
              </p>
              <button
                type="submit"
                disabled={busy}
                className="gloss rounded-full px-5 py-2 font-semibold text-pure disabled:opacity-50"
              >
                Send report
              </button>
            </form>
          )}
        </div>
      )}

      <div
        ref={list}
        // Reachable with the keyboard, so it can be scrolled without a mouse.
        tabIndex={0}
        role="log"
        aria-label="Messages"
        className="h-[50dvh] min-h-64 space-y-3 overflow-y-auto p-4 sm:p-5"
      >
        {olderHref && (
          <p className="text-center">
            <Link href={olderHref} scroll={false} className="text-sm text-amber-400 hover:underline">
              Show older messages
            </Link>
          </p>
        )}
        {messages.map(({ id: key, mine, body, at, quote }) => (
          <div
            key={key}
            id={`message-${key}`}
            className={`group flex items-center gap-1 ${mine ? '' : 'flex-row-reverse justify-end'}`}
          >
            <div className={`flex shrink-0 ${mine ? 'ml-auto' : ''}`}>
              <button
                type="button"
                onClick={() => remove(key, mine)}
                disabled={busy}
                aria-label={`Delete message: ${body.slice(0, 40)}`}
                title={mine ? 'Delete for both' : 'Delete for me'}
                className={`${messageAction} hover:bg-red-500/10 hover:text-red-400`}
              >
                <TrashIcon className="h-4 w-4" />
              </button>
              {!blocked && (
                <button
                  type="button"
                  onClick={() => setReplyTo({ id: key, mine, body })}
                  aria-label={`Reply to: ${body.slice(0, 40)}`}
                  title="Reply"
                  className={`${messageAction} hover:bg-amber-500/10 hover:text-amber-300`}
                >
                  <ReplyIcon className="h-4 w-4" />
                </button>
              )}
            </div>
            <div
              className={`min-w-0 max-w-[85%] rounded-2xl px-4 py-2.5 sm:max-w-[70%] ${
                mine ? 'gloss rounded-br-md text-pure' : 'rounded-bl-md bg-amber-500/10 text-stone-100'
              }`}
            >
              {quote && (
                <button
                  type="button"
                  onClick={() => showMessage(quote.id)}
                  title="Show this message"
                  className={`-mx-1.5 mb-2 block w-[calc(100%+0.75rem)] rounded-lg border-l-4 px-2.5 py-1.5 text-left text-sm ${
                    mine ? 'border-pure/70 bg-pure/15 outline-pure' : 'border-amber-500 bg-amber-500/10'
                  }`}
                >
                  <span className="sr-only">In reply to </span>
                  <span className="block truncate font-semibold">{quote.mine ? 'You' : person.name}</span>
                  <span className="line-clamp-2 [overflow-wrap:anywhere]">{quote.body}</span>
                </button>
              )}
              <span className="sr-only">{mine ? 'You' : person.name}: </span>
              <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{body}</p>
              <LocalTime
                at={at}
                className={`mt-1 block text-right text-xs ${mine ? 'text-pure/80' : 'text-stone-400'}`}
              />
            </div>
          </div>
        ))}
      </div>

      {blocked ? (
        <p className="border-t border-white/10 p-5 text-center text-stone-400">
          You blocked {person.name}. Unblock to write again.
        </p>
      ) : (
        <MessageForm
          target={{ conversation: id }}
          name={person.name}
          replyTo={replyTo}
          onCancelReply={() => setReplyTo(null)}
          onSent={() => {
            setReplyTo(null);
            router.refresh();
          }}
        />
      )}
    </section>
  );
}
