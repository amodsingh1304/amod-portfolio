'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { postJson } from '@/components/admin/api';
import { FormAlert, authButton } from '@/components/admin/AuthCard';
import CodeInput from '@/components/admin/CodeInput';
import { NewPasswordFields } from '@/components/admin/PasswordInput';
import { CODE_LENGTH, CODE_MINUTES, newPasswordProblem } from '@/lib/passwordPolicy';

type Step = 'request' | 'verify' | 'done';
type Message = { tone: 'error' | 'success'; text: string } | null;

/** Step 1 emails a code to the admin address; step 2 takes the code and the new password. */
export default function ForgotPasswordForm() {
  const [step, setStep] = useState<Step>('request');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  async function sendCode() {
    setMessage(null);
    setBusy(true);
    const result = await postJson('/api/auth/forgot', {});
    setBusy(false);
    if (!result.ok) return setMessage({ tone: 'error', text: result.error });

    setCode('');
    setStep('verify');
    setMessage({
      tone: 'success',
      text: `We emailed a ${CODE_LENGTH}-digit code to the admin email address. It expires in ${CODE_MINUTES} minutes.`,
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (code.length !== CODE_LENGTH) {
      return setMessage({ tone: 'error', text: `Enter the ${CODE_LENGTH}-digit code from the email` });
    }
    const problem = newPasswordProblem(password, confirmation);
    if (problem) return setMessage({ tone: 'error', text: problem });

    setMessage(null);
    setBusy(true);
    const result = await postJson('/api/auth/reset', { code, newPassword: password });
    setBusy(false);

    if (result.ok) return setStep('done');
    if (result.status === 410) setCode('');
    setMessage({ tone: 'error', text: result.error });
  }

  if (step === 'done') {
    return (
      <div className="space-y-6">
        <FormAlert tone="success">
          Your password has been changed. Every device that was signed in has been signed out.
        </FormAlert>
        <Link href="/admin/login" className={`${authButton} block text-center`}>
          Log in with your new password
        </Link>
      </div>
    );
  }

  const errorId = message?.tone === 'error' ? 'forgot-error' : undefined;
  const alert = message && (
    <FormAlert tone={message.tone} id={errorId}>
      {message.text}
    </FormAlert>
  );

  if (step === 'request') {
    return (
      <div className="space-y-6">
        <p className="text-slate-300">
          We&apos;ll email a {CODE_LENGTH}-digit code to the admin email address. Enter it here with your new
          password. The code works once and expires in {CODE_MINUTES} minutes.
        </p>
        {alert}
        <button type="button" onClick={sendCode} disabled={busy} className={authButton}>
          {busy ? 'Sending…' : 'Email me a code'}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {alert}
      <CodeInput id="reset-code" value={code} onChange={setCode} autoFocus describedBy={errorId} />
      <NewPasswordFields
        password={password}
        confirmation={confirmation}
        onPasswordChange={setPassword}
        onConfirmationChange={setConfirmation}
        describedBy={errorId}
      />
      <button type="submit" disabled={busy || !code || !password || !confirmation} className={authButton}>
        {busy ? 'Saving…' : 'Set new password'}
      </button>
      <button
        type="button"
        onClick={sendCode}
        disabled={busy}
        className="w-full text-sm text-amber-400 transition-colors hover:underline disabled:opacity-50"
      >
        Didn&apos;t get it? Send a new code
      </button>
    </form>
  );
}
