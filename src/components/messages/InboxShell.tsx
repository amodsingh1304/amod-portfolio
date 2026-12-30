import Link from 'next/link';
import type { ReactNode } from 'react';
import AcceptMessages from '@/components/messages/AcceptMessages';
import Avatar from '@/components/messages/Avatar';
import LocalTime from '@/components/messages/LocalTime';
import PublicShell from '@/components/site/PublicShell';
import { display } from '@/lib/fonts';
import type { ConversationSummary } from '@/lib/messages';

const panel = 'rounded-3xl border border-white/10 bg-surface shadow-lg shadow-shade/15';

/** The list of conversations beside the open one. Phones show one of the two at a time. */
export default function InboxShell({
  conversations,
  accepts,
  selected,
  children,
}: {
  conversations: ConversationSummary[];
  accepts: boolean;
  selected?: string;
  children?: ReactNode;
}) {
  return (
    <PublicShell current="messages">
      <main id="main" className="container-p w-full flex-1 py-5 sm:py-8">
        <h1
          className={`${display.className} text-3xl font-bold tracking-tight text-white sm:text-4xl ${children ? 'max-lg:sr-only' : ''}`}
        >
          Inbox
        </h1>
        <div className="grid items-start gap-6 lg:mt-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
          <div className={`space-y-4 ${children ? 'hidden lg:block' : 'max-lg:mt-5'}`}>
            {conversations.length > 0 ? (
              <ul className={`${panel} max-h-[65dvh] overflow-y-auto p-2`} aria-label="Conversations">
                {conversations.map(({ id, person, preview, mine, at, unread }) => (
                  <li key={id}>
                    <Link
                      href={`/dashboard/messages/${id}`}
                      aria-current={id === selected ? 'page' : undefined}
                      className="flex items-center gap-3 rounded-2xl p-3 transition-colors hover:bg-amber-500/5 aria-[current=page]:bg-amber-500/10"
                    >
                      <Avatar person={person} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span
                            className={`truncate ${unread ? 'font-bold text-white' : 'font-medium text-stone-200'}`}
                          >
                            {person.name}
                          </span>
                          <LocalTime at={at} className="shrink-0 text-xs text-stone-400" />
                        </span>
                        <span className="flex items-center gap-2">
                          <span
                            className={`min-w-0 flex-1 truncate text-sm ${unread ? 'font-medium text-stone-200' : 'text-stone-400'}`}
                          >
                            {mine && 'You: '}
                            {preview}
                          </span>
                          {unread && (
                            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-500">
                              <span className="sr-only">Unread</span>
                            </span>
                          )}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className={`${panel} p-6 text-stone-300`}>
                <p className="text-lg font-semibold text-white">No messages yet</p>
                <p className="mt-1">
                  Go to Published profiles and click <strong>Message</strong> under someone’s name.
                </p>
                <Link
                  href="/portfolios"
                  className="mt-4 inline-block font-semibold text-amber-400 hover:underline"
                >
                  See published profiles
                </Link>
              </div>
            )}
            <AcceptMessages initial={accepts} />
          </div>
          {children ? (
            <div className={`${panel} min-w-0`}>{children}</div>
          ) : (
            conversations.length > 0 && (
              <p
                className={`${panel} hidden min-h-[24rem] items-center justify-center p-8 text-stone-400 lg:flex`}
              >
                Choose a conversation to read it.
              </p>
            )
          )}
        </div>
      </main>
    </PublicShell>
  );
}
