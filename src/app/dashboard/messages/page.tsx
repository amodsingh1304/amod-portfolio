import type { Metadata } from 'next';
import InboxProblem from '@/components/messages/InboxProblem';
import InboxShell from '@/components/messages/InboxShell';
import { loadInbox } from '@/components/messages/loadInbox';
import { MessageError } from '@/lib/messages';

export const metadata: Metadata = { title: 'Inbox', robots: { index: false } };

export default async function InboxPage() {
  let inbox: Awaited<ReturnType<typeof loadInbox>>;
  try {
    inbox = await loadInbox();
  } catch (error) {
    if (error instanceof MessageError) return <InboxProblem message={error.message} />;
    throw error;
  }
  return <InboxShell conversations={inbox.conversations} accepts={inbox.accepts} />;
}
