import { NextResponse, type NextRequest } from 'next/server';
import { errorResponse, readBody, requireUser } from '@/lib/authApi';
import { NO_STORE, isSameOrigin, jsonError, tooManyRequests } from '@/lib/http';
import { getOwnPortfolio } from '@/lib/portfolios';
import { rateLimit } from '@/lib/rateLimit';
import { revalidatePortfolios } from '@/lib/revalidate';
import { deleteUserFiles } from '@/lib/storage';
import { getSupabase } from '@/lib/supabase/admin';
import { createAuthClient } from '@/lib/supabase/auth';

/**
 * Deletes the signed-in user's account: their files, their portfolio (removed with the account by
 * the foreign key) and the account itself. Needs the password, so a left-open browser is not enough.
 */
export async function DELETE(request: NextRequest) {
  if (!isSameOrigin(request)) return jsonError('Forbidden', 403);
  const user = await requireUser();
  if (user instanceof NextResponse) return user;

  const limit = await rateLimit(`delete-account:${user.id}`, 5, 15 * 60 * 1000);
  if (limit.limited) return tooManyRequests('Too many attempts. Try again later.', limit);

  const body = await readBody<{ password: unknown }>(request);
  if (body instanceof NextResponse) return body;
  if (typeof body.password !== 'string' || !body.password) return jsonError('Enter your password', 400);

  const admin = getSupabase();
  if (!admin) return jsonError('Accounts are not available on this site right now.', 503);

  try {
    const supabase = await createAuthClient();
    const check = await supabase.auth.signInWithPassword({ email: user.email!, password: body.password });
    if (check.error) return jsonError('Your password is incorrect', 400);

    const portfolio = await getOwnPortfolio(user.id);
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) {
      console.error('Deleting account failed:', error.message);
      return jsonError('Could not delete the account. Please try again.', 500);
    }
    // Only once the account is really gone: a failed deletion must not cost anyone their files.
    await deleteUserFiles(user.id).catch((cause) => console.error('Deleting files failed:', cause));
    await supabase.auth.signOut({ scope: 'local' });
    if (portfolio) revalidatePortfolios(portfolio.username);
    return NextResponse.json({ success: true }, { headers: NO_STORE });
  } catch (error) {
    return errorResponse(error);
  }
}
