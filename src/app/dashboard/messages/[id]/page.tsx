import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Conversation from '@/components/messages/Conversation';
import InboxProblem from '@/components/messages/InboxProblem';
import InboxShell from '@/components/messages/InboxShell';
import { loadInbox } from '@/components/messages/loadInbox';
import { MESSAGE_LIMITS } from '@/lib/constants';
import { MessageError, openConversation } from '@/lib/messages';

export const metadata: Metadata = { title: 'Inbox', robots: { index: false } };

const MAX_SHOWN = 1000;

/** One conversation. For anyone who is not in it, the page does not exist. */
export default async function ConversationPage({
  params,
  searchParams,
}: PageProps<'/dashboard/messages/[id]'>) {
  const [{ id }, { show }] = await Promise.all([params, searchParams]);
  const shown = Math.min(Math.max(Math.trunc(Number(show)) || 0, MESSAGE_LIMITS.page), MAX_SHOWN);
  let inbox: Awaited<ReturnType<typeof loadInbox>>;
  let conversation: Awaited<ReturnType<typeof openConversation>>;
  try {
    inbox = await loadInbox();
    conversation = await openConversation(inbox.userId, id, shown);
  } catch (error) {
    if (!(error instanceof MessageError)) throw error;
    if (error.status === 404) notFound();
    return <InboxProblem message={error.message} />;
  }

  return (
    <InboxShell conversations={inbox.conversations} accepts={inbox.accepts} selected={conversation.id}>
      <Conversation
        key={conversation.id}
        id={conversation.id}
        person={conversation.person}
        blocked={conversation.blocked}
        messages={conversation.messages}
        olderHref={
          conversation.hasOlder && shown < MAX_SHOWN
            ? `/dashboard/messages/${conversation.id}?show=${shown + MESSAGE_LIMITS.page}`
            : null
        }
      />
    </InboxShell>
  );
}
