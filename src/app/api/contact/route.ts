import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { clientIp, isRateLimited } from '@/lib/rateLimit';
import { readContent } from '@/lib/contentStore';

// Always read the latest saved email address.
export const fetchCache = 'force-no-store';

const EMAIL_PATTERN = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:"]+$/;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export async function POST(request: NextRequest) {
  try {
    if (isRateLimited(`contact:${clientIp(request)}`, 5, 60 * 60 * 1000)) {
      return NextResponse.json({ error: 'Too many messages. Try again later.' }, { status: 429 });
    }

    const body = await request.json();
    const name = clean(body.name).replace(/[\r\n]+/g, ' ');
    const email = clean(body.email);
    const message = clean(body.message);

    if (!name || !email || !message) {
      return NextResponse.json({ error: 'Name, email, and message are required' }, { status: 400 });
    }
    if (name.length > 100 || email.length > 254 || message.length > 5000) {
      return NextResponse.json({ error: 'Input is too long' }, { status: 400 });
    }
    if (!EMAIL_PATTERN.test(email)) {
      return NextResponse.json({ error: 'Invalid email address' }, { status: 400 });
    }

    const contactEmail = (await readContent()).contact?.email;

    if (!contactEmail) {
      return NextResponse.json({ error: 'Contact email is not configured in admin' }, { status: 500 });
    }

    const smtpPass = process.env.SMTP_PASS;

    if (!smtpPass) {
      return NextResponse.json({ error: 'Email password is not configured' }, { status: 500 });
    }

    const host = process.env.SMTP_HOST || 'smtp.gmail.com';
    const port = Number(process.env.SMTP_PORT) || 587;
    const smtpUser = process.env.SMTP_USER || contactEmail;

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: {
        user: smtpUser,
        pass: smtpPass,
      },
    });

    await transporter.sendMail({
      from: { name, address: smtpUser },
      replyTo: email,
      to: contactEmail,
      subject: `New message from ${name}`,
      text: `From: ${name} <${email}>\n\n${message}`,
      html: `<p><strong>From:</strong> ${escapeHtml(name)} &lt;${escapeHtml(email)}&gt;</p><p>${escapeHtml(message).replace(/\r?\n/g, '<br/>')}</p>`,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Contact form error:', error);
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 });
  }
}
