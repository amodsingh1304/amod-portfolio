'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { postJson } from '@/components/admin/api';
import { FormAlert, authButton } from '@/components/admin/AuthCard';
import EmailInput from '@/components/admin/EmailInput';
import PasswordInput from '@/components/admin/PasswordInput';
import VerifyEmailForm from '@/components/admin/VerifyEmailForm';

export default function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);

  function goOn() {
    router.replace(next);
    router.refresh();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setLoading(true);
    const result = await postJson('/api/auth/login', { email, password });
    setLoading(false);
    if (result.ok) return goOn();
    if (result.status === 403) setConfirming(true);
    setError(result.error);
  }

  if (confirming) {
    return (
      <VerifyEmailForm
        email={email.trim().toLowerCase()}
        password={password}
        onVerified={goOn}
        intro={error}
      />
    );
  }

  const errorId = error ? 'login-error' : undefined;
  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <EmailInput value={email} onChange={setEmail} autoFocus describedBy={errorId} />
      <PasswordInput
        id="password"
        label="Password"
        value={password}
        onChange={setPassword}
        autoComplete="current-password"
        invalid={Boolean(error)}
        describedBy={errorId}
      />
      {error && (
        <FormAlert tone="error" id={errorId}>
          {error}
        </FormAlert>
      )}
      <button type="submit" disabled={loading || !email || !password} className={authButton}>
        {loading ? 'Logging in…' : 'Log in'}
      </button>
    </form>
  );
}
