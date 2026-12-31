'use client';

import { useState, type FormEvent, type InputHTMLAttributes } from 'react';
import { postJson } from '@/components/admin/api';
import { FormAlert, authButton } from '@/components/admin/AuthCard';
import { inputClass } from '@/components/admin/fields';
import { CONTACT_LIMITS } from '@/lib/constants';

const labelClass = 'mb-2 block text-sm font-medium text-slate-300';

/** Writes to the people who run the site. */
export default function SiteContactForm() {
  const [error, setError] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setState('sending');
    const result = await postJson('/api/contact/site', Object.fromEntries(new FormData(event.currentTarget)));
    setState(result.ok ? 'sent' : 'idle');
    if (!result.ok) setError(result.error);
  }

  if (state === 'sent') {
    return (
      <FormAlert tone="success">Thank you. We have received your message and will reply soon.</FormAlert>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <Field label="Your name" name="name" autoComplete="name" required maxLength={CONTACT_LIMITS.name} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Your email"
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={CONTACT_LIMITS.email}
        />
        <Field
          label="Phone number (optional)"
          name="phone"
          type="tel"
          autoComplete="tel"
          maxLength={CONTACT_LIMITS.phone}
        />
      </div>
      <div>
        <label htmlFor="site-message" className={labelClass}>
          Your message
        </label>
        <textarea
          id="site-message"
          name="message"
          required
          rows={4}
          maxLength={CONTACT_LIMITS.message}
          className={inputClass}
        />
      </div>

      {/* Spam trap: hidden from people and assistive tech, filled in by naive bots. */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="site-website">Website</label>
        <input id="site-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      {error && <FormAlert tone="error">{error}</FormAlert>}
      <button type="submit" disabled={state === 'sending'} className={authButton}>
        {state === 'sending' ? 'Sending…' : 'Send message'}
      </button>
    </form>
  );
}

function Field({
  label,
  name,
  type = 'text',
  ...rest
}: { label: string; name: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={`site-${name}`} className={labelClass}>
        {label}
      </label>
      <input id={`site-${name}`} name={name} type={type} className={inputClass} {...rest} />
    </div>
  );
}
