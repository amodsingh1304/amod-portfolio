import 'server-only';
import { redirect } from 'next/navigation';
import { acceptsMessages, listConversations } from '@/lib/messages';
import { getOwnProfile } from '@/lib/portfolios';
import { getCurrentUser } from '@/lib/supabase/auth';

/** The signed-in person's inbox, for the pages that show it. */
export async function loadInbox() {
  // The proxy already redirects signed-out visitors; this is the authoritative check.
  const user = await getCurrentUser();
  if (!user) redirect('/login?next=/dashboard/messages');
  if (!(await getOwnProfile(user.id))) redirect('/dashboard');
  const [conversations, accepts] = await Promise.all([listConversations(user.id), acceptsMessages(user.id)]);
  return { userId: user.id, conversations, accepts };
}
