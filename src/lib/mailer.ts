import 'server-only';
import nodemailer, { type Transporter } from 'nodemailer';
import type { ContactMessage } from '@/lib/contact';

let transporter: Transporter | null = null;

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
  if (transporter) return transporter;
  const port = Number(process.env.SMTP_PORT) || 587;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: { user, pass: process.env.SMTP_PASS },
  });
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
