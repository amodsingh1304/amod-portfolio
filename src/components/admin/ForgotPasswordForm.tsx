'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { postJson } from '@/components/admin/api';
import { FormAlert, authButton } from '@/components/admin/AuthCard';
import CodeInput from '@/components/admin/CodeInput';
import EmailInput from '@/components/admin/EmailInput';
import { NewPasswordFields } from '@/components/admin/PasswordInput';
import { newPasswordProblem } from '@/lib/passwordPolicy';

type Message = { tone: 'error' | 'success'; text: string } | null;

/** Step 1 emails a code to the account's address; step 2 takes the code and a new password. */
export default function ForgotPasswordForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  async function sendCode(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const address = (sentTo ?? email).trim().toLowerCase();
    setMessage(null);
    setBusy(true);
    const result = await postJson('/api/auth/forgot', { email: address });
    setBusy(false);
    if (!result.ok) return setMessage({ tone: 'error', text: result.error });

    setSentTo(address);
    setCode('');
    setMessage({
      tone: 'success',
      text: `If ${address} has an account, we've emailed it a code. Enter it below with your new password.`,
    });
  }

  async function reset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = newPasswordProblem(password, confirmation);
    if (problem) return setMessage({ tone: 'error', text: problem });

    setMessage(null);
    setBusy(true);
    const result = await postJson('/api/auth/reset', { email: sentTo, code, password });
    setBusy(false);
    if (!result.ok) return setMessage({ tone: 'error', text: result.error });
    router.replace('/dashboard');
    router.refresh();
  }

  const errorId = message?.tone === 'error' ? 'forgot-error' : undefined;
  const alert = message && (
    <FormAlert tone={message.tone} id={errorId}>
      {message.text}
    </FormAlert>
  );

  if (!sentTo) {
    return (
      <form onSubmit={sendCode} className="space-y-5" noValidate>
        <p className="text-slate-300">Enter your account&apos;s email and we&apos;ll send you a code.</p>
        <EmailInput value={email} onChange={setEmail} autoFocus describedBy={errorId} />
        {alert}
        <button type="submit" disabled={busy || !email} className={authButton}>
          {busy ? 'Sending…' : 'Email me a code'}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={reset} className="space-y-5" noValidate>
      {alert}
      <CodeInput id="reset-code" value={code} onChange={setCode} autoFocus describedBy={errorId} />
      <NewPasswordFields
        password={password}
        confirmation={confirmation}
        onPasswordChange={setPassword}
        onConfirmationChange={setConfirmation}
        describedBy={errorId}
      />
      <button
        type="submit"
        disabled={busy || code.length < 6 || !password || !confirmation}
        className={authButton}
      >
        {busy ? 'Saving…' : 'Set new password'}
      </button>
      <button
        type="button"
        onClick={() => void sendCode()}
        disabled={busy}
        className="w-full text-sm text-amber-400 transition-colors hover:underline disabled:opacity-50"
      >
        Didn&apos;t get it? Send a new code
      </button>
    </form>
  );
}
