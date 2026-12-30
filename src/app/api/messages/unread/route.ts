import { NextResponse } from 'next/server';
import { errorResponse, requireUser } from '@/lib/authApi';
import { NO_STORE } from '@/lib/http';
import { InboxNotReadyError, countUnread } from '@/lib/messages';

/** How many conversations have something new, for the number on the Inbox button. */
export async function GET() {
  const user = await requireUser();
  if (user instanceof NextResponse) return user;
  try {
    return NextResponse.json({ unread: await countUnread(user.id) }, { headers: NO_STORE });
  } catch (error) {
    if (error instanceof InboxNotReadyError) return NextResponse.json({ unread: 0 }, { headers: NO_STORE });
    return errorResponse(error);
  }
}
