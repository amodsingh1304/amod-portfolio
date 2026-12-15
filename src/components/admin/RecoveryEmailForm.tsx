'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { postJson } from '@/components/admin/api';
import { FormAlert, authButton } from '@/components/admin/AuthCard';
import CodeInput from '@/components/admin/CodeInput';
import { inputClass } from '@/components/admin/fields';
import PasswordInput from '@/components/admin/PasswordInput';
import { CONTACT_LIMITS } from '@/lib/constants';
import { CODE_LENGTH, CODE_MINUTES } from '@/lib/passwordPolicy';

type Message = { tone: 'error' | 'success'; text: string } | null;

type Props = {
  /** The address bound here, if any. */
  boundEmail: string | null;
};

/**
 * Binds the Gmail (or any address) that "Forgot password?" emails codes to.
 * Step 1: address + current password → a code is emailed there. Step 2: enter the code.
 */
export default function RecoveryEmailForm({ boundEmail }: Props) {
  const router = useRouter();
  const [bound, setBound] = useState(boundEmail);
  const [email, setEmail] = useState('');
  const [current, setCurrent] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  async function call(body: Record<string, string>) {
    setMessage(null);
    setBusy(true);
    const result = await postJson('/api/auth/recovery-email', body);
    setBusy(false);
    if (result.status === 401) router.replace('/admin/login');
    else if (!result.ok) setMessage({ tone: 'error', text: result.error });
    return result;
  }

  async function sendCode(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const address = (pending ?? email).trim().toLowerCase();
    if (!(await call({ action: 'send', email: address, currentPassword: current })).ok) return;
    setPending(address);
    setCode('');
    setMessage({
      tone: 'success',
      text: `We emailed a ${CODE_LENGTH}-digit code to ${address}. It expires in ${CODE_MINUTES} minutes.`,
    });
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await call({ action: 'verify', code });
    if (result.status === 410) {
      setCode('');
      return;
    }
    if (!result.ok) return;
    setBound(pending);
    setPending(null);
    setEmail('');
    setCurrent('');
    setCode('');
    setMessage({ tone: 'success', text: `Done. Reset codes will now go to ${pending}.` });
  }

  async function remove() {
    if (!(await call({ action: 'remove', currentPassword: current })).ok) return;
    setBound(null);
    setCurrent('');
    setMessage({ tone: 'success', text: 'Recovery email removed.' });
  }

  function startOver() {
    setPending(null);
    setCode('');
    setMessage(null);
  }

  const errorId = message?.tone === 'error' ? 'recovery-error' : undefined;
  const alert = message && (
    <FormAlert tone={message.tone} id={errorId}>
      {message.text}
    </FormAlert>
  );

  if (pending) {
    return (
      <form onSubmit={verifyCode} className="space-y-5" noValidate>
        {alert}
        <CodeInput id="recovery-code" value={code} onChange={setCode} autoFocus describedBy={errorId} />
        <button type="submit" disabled={busy || code.length !== CODE_LENGTH} className={authButton}>
          {busy ? 'Checking…' : 'Confirm and bind'}
        </button>
        <div className="flex justify-between text-sm">
          <button
            type="button"
            onClick={() => void sendCode()}
            disabled={busy}
            className="text-amber-400 hover:underline disabled:opacity-50"
          >
            Send a new code
          </button>
          <button
            type="button"
            onClick={startOver}
            disabled={busy}
            className="text-slate-400 hover:text-slate-200 disabled:opacity-50"
          >
            Use a different email
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={sendCode} className="space-y-5" noValidate>
      {bound ? (
        <p className="text-sm text-slate-400">
          Password reset codes go only to <span className="font-medium text-slate-200">{bound}</span>.
        </p>
      ) : (
        // A standing notice, not an alert: screen readers should not announce it as urgent on load.
        <p className="rounded-lg border border-amber-500/50 bg-amber-950/30 px-4 py-3 text-amber-200">
          No recovery email yet. Add your Gmail so you can reset your password with a code if you forget it.
        </p>
      )}
      <div>
        <label htmlFor="recovery-email" className="mb-2 block text-sm font-medium text-slate-300">
          {bound ? 'New recovery email' : 'Recovery email'}
        </label>
        <input
          id="recovery-email"
          name="recovery-email"
          type="email"
          autoComplete="email"
          inputMode="email"
          maxLength={CONTACT_LIMITS.email}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@gmail.com"
          aria-describedby={errorId}
          className={inputClass}
        />
      </div>
      <PasswordInput
        id="recovery-current-password"
        label="Current password"
        value={current}
        onChange={setCurrent}
        autoComplete="current-password"
        describedBy={errorId}
      />
      {alert}
      <button type="submit" disabled={busy || !current || !email.trim()} className={authButton}>
        {busy ? 'Sending…' : 'Send code to this email'}
      </button>
      {bound && (
        <button
          type="button"
          onClick={() => void remove()}
          disabled={busy || !current}
          className="w-full text-sm text-slate-400 transition-colors hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Remove recovery email
        </button>
      )}
    </form>
  );
}
