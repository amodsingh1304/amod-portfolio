import 'server-only';
import { isMailConfigured, sendResetCodeEmail, sendSignupCodeEmail } from '@/lib/mailer';
import { rateLimit } from '@/lib/rateLimit';
import { getSupabase } from '@/lib/supabase/admin';

// Supabase creates and checks the codes; this site emails them itself, through the SMTP settings
// (the same Gmail as the contact form). Supabase never sends an email, so it needs no email setup.

export class EmailNotConfiguredError extends Error {
  override name = 'EmailNotConfiguredError';
  constructor() {
    super('Email is not set up on this site (SMTP settings), so codes cannot be sent.');
  }
}

/** Too many codes asked for one address: protects people's inboxes. */
export class TooManyCodesError extends Error {
  override name = 'TooManyCodesError';
  constructor() {
    super('Too many codes were sent to this email. Please wait an hour and try again.');
  }
}

export type SignupCodeResult = 'sent' | 'exists';

function admin() {
  const supabase = getSupabase();
  if (!supabase || !isMailConfigured()) throw new EmailNotConfiguredError();
  return supabase.auth.admin;
}

async function limitPerEmail(email: string) {
  const limit = await rateLimit(`code-mail:${email}`, 5, 60 * 60 * 1000);
  if (limit.limited) throw new TooManyCodesError();
}

/**
 * Creates the account (unconfirmed) if new, or a fresh code for one that is not confirmed yet, and
 * emails the code. Each new code replaces the last. Returns 'exists' for a confirmed account.
 * Callers must already know the password is the account's own (it is set here).
 */
export async function sendSignupCode(
  email: string,
  password: string,
  username?: string,
): Promise<SignupCodeResult> {
  const auth = admin();
  await limitPerEmail(email);
  const { data, error } = await auth.generateLink({
    type: 'signup',
    email,
    password,
    ...(username ? { options: { data: { username } } } : {}),
  });
  if (error?.code === 'email_exists') return 'exists';
  if (error) throw error;
  await sendSignupCodeEmail(email, data.properties.email_otp);
  return 'sent';
}

/** Emails a password reset code if the address has an account. Silent either way. */
export async function sendResetCode(email: string): Promise<void> {
  const auth = admin();
  await limitPerEmail(email);
  const { data, error } = await auth.generateLink({ type: 'recovery', email });
  if (error?.code === 'user_not_found') return;
  if (error) throw error;
  await sendResetCodeEmail(email, data.properties.email_otp);
}
