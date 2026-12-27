'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { postJson } from '@/components/admin/api';
import { FormAlert, authButton } from '@/components/admin/AuthCard';
import PasswordInput, { NewPasswordFields } from '@/components/admin/PasswordInput';
import { newPasswordProblem } from '@/lib/passwordPolicy';

type Message = { tone: 'error' | 'success'; text: string } | null;

/** `fromResetLink`: arrived from a password reset email, so the current password is not asked for. */
export default function ChangePasswordForm({ fromResetLink = false }: { fromResetLink?: boolean }) {
  const [skipCurrent, setSkipCurrent] = useState(fromResetLink);
  const router = useRouter();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState<Message>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = newPasswordProblem(password, confirmation);
    if (problem) return setMessage({ tone: 'error', text: problem });

    setMessage(null);
    setSaving(true);
    const result = await postJson('/api/auth/password', { currentPassword: current, newPassword: password });
    setSaving(false);

    if (result.status === 401) {
      router.replace('/login');
      return;
    }
    if (!result.ok) return setMessage({ tone: 'error', text: result.error });

    setSkipCurrent(false);
    setCurrent('');
    setPassword('');
    setConfirmation('');
    setMessage({
      tone: 'success',
      text: 'Password changed. Any other device that was signed in has been signed out.',
    });
  }

  const errorId = message?.tone === 'error' ? 'password-error' : undefined;

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {skipCurrent ? (
        <p className="text-sm text-slate-300">Choose a new password for your account.</p>
      ) : (
        <PasswordInput
          id="current-password"
          label="Current password"
          value={current}
          onChange={setCurrent}
          autoComplete="current-password"
          describedBy={errorId}
        />
      )}
      <NewPasswordFields
        password={password}
        confirmation={confirmation}
        onPasswordChange={setPassword}
        onConfirmationChange={setConfirmation}
        describedBy={errorId}
      />
      {message && (
        <FormAlert tone={message.tone} id={errorId}>
          {message.text}
        </FormAlert>
      )}
      <button
        type="submit"
        disabled={saving || (!skipCurrent && !current) || !password || !confirmation}
        className={authButton}
      >
        {saving ? 'Saving…' : 'Change password'}
      </button>
    </form>
  );
}
