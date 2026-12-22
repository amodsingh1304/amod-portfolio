'use client';

import { useState, type FormEvent } from 'react';
import { CONTACT_LIMITS } from '@/lib/constants';

type Status = { state: 'idle' | 'sending' | 'sent' } | { state: 'error'; message: string };

const inputClass =
  'w-full rounded-lg border border-slate-700 bg-surface-deep/60 px-4 py-3 text-slate-200 outline-none transition placeholder:text-slate-500 focus:border-amber-500/60 focus:ring-2 focus:ring-amber-500/30';
const labelClass = 'mb-2 block text-sm font-medium text-amber-300/90';

const EMPTY = { name: '', email: '', message: '' };

/** `email` is the address shown above the form, or null when it is hidden. `username` picks the recipient. */
export default function ContactForm({ email, username }: { email: string | null; username: string }) {
  const [form, setForm] = useState(EMPTY);
  const [status, setStatus] = useState<Status>({ state: 'idle' });

  const update = (field: keyof typeof EMPTY) => (value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus({ state: 'sending' });
    const website = new FormData(event.currentTarget).get('website');

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, website, username }),
      });
      if (response.ok) {
        setStatus({ state: 'sent' });
        setForm(EMPTY);
        return;
      }
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      setStatus({ state: 'error', message: data?.error || 'Failed to send. Please try again.' });
    } catch {
      setStatus({ state: 'error', message: 'Network error. Check your connection and try again.' });
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="card-accent card-shine space-y-5 rounded-2xl border border-amber-500/20 bg-gradient-to-b from-surface-warm to-surface p-6 shadow-glow-form md:p-8"
    >
      <div>
        <h3 className="text-gradient-primary text-xl font-semibold">Send a message{email ? ' to' : ''}</h3>
        {email && <p className="mt-1 text-sm text-amber-400/80">{email}</p>}
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className={labelClass}>
            Your Name
          </label>
          <input
            id="contact-name"
            name="name"
            type="text"
            required
            autoComplete="name"
            maxLength={CONTACT_LIMITS.name}
            placeholder="Your Name"
            value={form.name}
            onChange={(e) => update('name')(e.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="contact-email" className={labelClass}>
            Your Email
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            maxLength={CONTACT_LIMITS.email}
            placeholder="Your Email"
            value={form.email}
            onChange={(e) => update('email')(e.target.value)}
            className={inputClass}
          />
        </div>
      </div>

      <div>
        <label htmlFor="contact-message" className={labelClass}>
          Your Message
        </label>
        <textarea
          id="contact-message"
          name="message"
          required
          rows={5}
          maxLength={CONTACT_LIMITS.message}
          placeholder="Your Message"
          value={form.message}
          onChange={(e) => update('message')(e.target.value)}
          className={inputClass}
        />
      </div>

      {/* Spam trap: hidden from people and assistive tech, filled in by naive bots. */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="contact-website">Website</label>
        <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <button
        type="submit"
        disabled={status.state === 'sending'}
        className="w-full rounded-lg bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-8 py-3 font-semibold text-white transition-all duration-300 hover:shadow-glow-button disabled:opacity-60 sm:w-auto"
      >
        {status.state === 'sending' ? 'Sending...' : 'Send Message'}
      </button>

      <div aria-live="polite" className="min-h-5 text-sm">
        {status.state === 'sent' && <p className="text-emerald-400">Message sent successfully!</p>}
        {status.state === 'error' && (
          <p role="alert" className="text-red-400">
            {status.message}
          </p>
        )}
      </div>
    </form>
  );
}
