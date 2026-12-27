'use client';

import { useState, type FormEvent } from 'react';
import { postJson } from '@/components/admin/api';
import { FormAlert, authButton } from '@/components/admin/AuthCard';
import CodeInput from '@/components/admin/CodeInput';

type Props = {
  email: string;
  /** The account's password: asking for a new code needs it. */
  password: string;
  onVerified: () => void;
  /** Shown above the code field, e.g. why confirmation is needed. */
  intro?: string;
};

/** Step two of sign-up: the code emailed to confirm the address. */
export default function VerifyEmailForm({ email, password, onVerified, intro }: Props) {
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setBusy(true);
    const result = await postJson('/api/auth/verify', { email, code });
    setBusy(false);
    if (result.ok) return onVerified();
    setMessage({ tone: 'error', text: result.error });
  }

  async function resend() {
    setMessage(null);
    setBusy(true);
    const result = await postJson('/api/auth/resend', { email, password });
    setBusy(false);
    setMessage(
      result.ok
        ? { tone: 'success', text: `We sent a new code to ${email}.` }
        : { tone: 'error', text: result.error },
    );
  }

  const errorId = message?.tone === 'error' ? 'verify-error' : undefined;
  return (
    <form onSubmit={verify} className="space-y-5" noValidate>
      <p className="text-slate-300">
        {intro ? `${intro} ` : ''}Enter the code we emailed to{' '}
        <span className="font-medium text-slate-100">{email}</span>. Check your spam folder if it isn&apos;t
        there within a minute.
      </p>
      <CodeInput id="signup-code" value={code} onChange={setCode} autoFocus describedBy={errorId} />
      {message && (
        <FormAlert tone={message.tone} id={errorId}>
          {message.text}
        </FormAlert>
      )}
      <button type="submit" disabled={busy || code.length < 6} className={authButton}>
        {busy ? 'Checking…' : 'Confirm email'}
      </button>
      <button
        type="button"
        onClick={resend}
        disabled={busy}
        className="w-full text-sm text-amber-400 transition-colors hover:underline disabled:opacity-50"
      >
        Didn&apos;t get it? Send a new code
      </button>
    </form>
  );
}
