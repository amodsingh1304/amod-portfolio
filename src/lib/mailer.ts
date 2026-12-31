import 'server-only';
import nodemailer, { type Transporter } from 'nodemailer';
import type { ContactMessage, SiteMessage } from '@/lib/contact';
import type { Report } from '@/lib/report';
import { getSiteUrl } from '@/lib/site';

/** One transporter per SMTP login, reused across requests. */
const transporters = new Map<string, Transporter>();

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isMailConfigured(): boolean {
  return Boolean(process.env.SMTP_PASS);
}

function getTransporter(user: string): Transporter {
  let transporter = transporters.get(user);
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 587;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port,
      secure: port === 465,
      auth: { user, pass: process.env.SMTP_PASS },
    });
    transporters.set(user, transporter);
  }
  return transporter;
}

/** Sends a contact-form message to `to`. The visitor's address is only used as Reply-To. */
export async function sendContactMessage(to: string, message: ContactMessage): Promise<void> {
  const user = process.env.SMTP_USER || to;
  const html = escapeHtml(message.message).replace(/\r?\n/g, '<br/>');

  await getTransporter(user).sendMail({
    from: { name: `${message.name} (via portfolio)`, address: user },
    replyTo: message.email,
    to,
    subject: `New message from ${message.name}`,
    text: `From: ${message.name} <${message.email}>\n\n${message.message}`,
    html: `<p><strong>From:</strong> ${escapeHtml(message.name)} &lt;${escapeHtml(message.email)}&gt;</p><p>${html}</p>`,
  });
}

/** Where reports and messages to the site go: REPORT_EMAIL, or the mailbox the site sends from. Null when email is not set up. */
export function reportRecipient(): string | null {
  return (isMailConfigured() && (process.env.REPORT_EMAIL || process.env.SMTP_USER)) || null;
}

/** Sends a message from the Contact us page to the people who run the site. Plain text, as for reports. */
export async function sendSiteMessage(to: string, { name, email, phone, message }: SiteMessage) {
  const user = process.env.SMTP_USER || to;
  await getTransporter(user).sendMail({
    from: { name: 'Portfolio contact', address: user },
    replyTo: email,
    to,
    subject: `Contact from ${name}`,
    text: [`Name: ${name}`, `Email: ${email}`, `Phone: ${phone || 'not given'}`, '', message].join('\n'),
  });
}

/** Sends a report to the people who run the site. Plain text: everything in it came from a stranger. */
export async function sendReport(to: string, { reason, profile, details, email }: Report): Promise<void> {
  const user = process.env.SMTP_USER || to;
  const next = reason.aboutProfile
    ? 'To hide the profile: Supabase, Table Editor, portfolios, set "published" to false.'
    : 'Before you change or delete an account, write to its login email and wait for an answer: anyone can type an address here.';
  await getTransporter(user).sendMail({
    from: { name: 'Portfolio reports', address: user },
    ...(email ? { replyTo: email } : {}),
    to,
    subject: reason.aboutProfile ? `Report about /${profile}: ${reason.label}` : `Account: ${reason.label}`,
    text: [
      `Reason: ${reason.label}`,
      ...(reason.aboutProfile ? [`Profile: ${new URL(`/${profile}`, getSiteUrl()).href}`] : []),
      `From: ${email || 'no email given'}`,
      '',
      details,
      '',
      '---',
      next,
    ].join('\n'),
  });
}

/** Sends the end of a reported conversation to the people who run the site. */
export async function sendConversationReport(
  to: string,
  report: {
    reporter: string;
    reported: string;
    reportedId: string;
    messages: { mine: boolean; body: string; at: string; deleted: boolean }[];
    details: string;
    email: string;
  },
): Promise<void> {
  const user = process.env.SMTP_USER || to;
  const { reporter, reported, reportedId, messages, details, email } = report;
  await getTransporter(user).sendMail({
    from: { name: 'Portfolio reports', address: user },
    ...(email ? { replyTo: email } : {}),
    to,
    subject: `Report about messages from /${reported}`,
    text: [
      `Reported: /${reported} (account ${reportedId})`,
      `Reported by: /${reporter}`,
      '',
      details,
      '',
      `--- The last ${messages.length} messages ---`,
      ...messages.map(
        ({ mine, body, at, deleted }) =>
          `[${at}] /${mine ? reporter : reported}${deleted ? ' (deleted by them later)' : ''}: ${body}`,
      ),
      '',
      '---',
      'To stop the account: Supabase, Authentication, Users, find the account above, Ban user.',
    ].join('\n'),
  });
}

/** One emailed code. The code is digits only, so it needs no escaping. */
async function sendCode(to: string, subject: string, intro: string, code: string) {
  const user = process.env.SMTP_USER || to;
  const outro = "If this wasn't you, ignore this email. Nothing will change.";
  const expiry = 'It works once and expires in 1 hour. Only the newest code works.';

  await getTransporter(user).sendMail({
    from: { name: 'Portfolio', address: user },
    to,
    subject: `${code} is your ${subject}`,
    text: `${intro}\n\n${code}\n\n${expiry}\n\n${outro}`,
    html:
      `<p>${intro}</p>` +
      `<p style="font-size:28px;font-weight:bold;letter-spacing:6px;font-family:monospace">${code}</p>` +
      `<p>${expiry}</p><p>${outro}</p>`,
  });
}

export function sendSignupCodeEmail(to: string, code: string): Promise<void> {
  return sendCode(
    to,
    'sign-up code',
    'Welcome! To finish creating your portfolio account, enter this code on the sign-up page:',
    code,
  );
}

export function sendResetCodeEmail(to: string, code: string): Promise<void> {
  return sendCode(
    to,
    'password reset code',
    'Someone asked to reset the password for your portfolio account. Enter this code on the reset page:',
    code,
  );
}
