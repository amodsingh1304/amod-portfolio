import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { safeNextPath } from '@/lib/authApi';
import { getSiteUrl } from '@/lib/site';
import { authKeys, createAuthClient } from '@/lib/supabase/auth';

const OTP_TYPES = new Set<EmailOtpType>([
  'signup',
  'email',
  'recovery',
  'invite',
  'magiclink',
  'email_change',
]);

/**
 * Where the links in Supabase's emails land, for people who click the link instead of typing the
 * code. Handles both link styles: `?token_hash=…&type=…` and `?code=…`.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNextPath(params.get('next'));
  // The site's own address, not request.url: `next dev -H 0.0.0.0` reports 0.0.0.0, which browsers
  // cannot open. It is also where the email link was sent, so the session cookie lands there.
  const site = getSiteUrl();
  const failed = new URL('/login?error=link', site);
  if (!authKeys()) return NextResponse.redirect(failed);

  const supabase = await createAuthClient();
  const tokenHash = params.get('token_hash');
  const type = params.get('type') as EmailOtpType | null;
  const code = params.get('code');

  let ok = false;
  if (tokenHash && type && OTP_TYPES.has(type)) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  } else if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  }

  // A recovery link signs the user in; send them to set a new password.
  const destination = type === 'recovery' ? '/dashboard/account?reset=1' : next;
  return NextResponse.redirect(ok ? new URL(destination, site) : failed);
}
