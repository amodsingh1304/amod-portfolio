import 'server-only';
import nodemailer, { type Transporter } from 'nodemailer';
import type { ContactMessage } from '@/lib/contact';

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

/** One emailed code. The code is digits only, so it needs no escaping. */
async function sendCode(to: string, subject: string, intro: string, code: string, minutes: number) {
  const user = process.env.SMTP_USER || to;
  const outro = "If this wasn't you, ignore this email. Nothing has changed.";

  await getTransporter(user).sendMail({
    from: { name: 'Portfolio admin', address: user },
    to,
    subject: `${code} is your ${subject}`,
    text: `${intro}\n\n${code}\n\nIt works once and expires in ${minutes} minutes.\n\n${outro}`,
    html:
      `<p>${intro}</p>` +
      `<p style="font-size:28px;font-weight:bold;letter-spacing:6px;font-family:monospace">${code}</p>` +
      `<p>It works once and expires in ${minutes} minutes.</p><p>${outro}</p>`,
  });
}

export function sendPasswordResetCode(to: string, code: string, minutes: number): Promise<void> {
  return sendCode(
    to,
    'admin password reset code',
    'Someone asked to reset the admin password for your portfolio. Enter this code on the reset page:',
    code,
    minutes,
  );
}

export function sendRecoveryEmailCode(to: string, code: string, minutes: number): Promise<void> {
  return sendCode(
    to,
    'recovery email confirmation code',
    'To make this address the recovery email for your portfolio admin, enter this code on the Account page:',
    code,
    minutes,
  );
}
