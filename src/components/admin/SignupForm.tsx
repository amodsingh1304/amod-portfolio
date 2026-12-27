'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { postJson } from '@/components/admin/api';
import { FormAlert, authButton } from '@/components/admin/AuthCard';
import EmailInput from '@/components/admin/EmailInput';
import { NewPasswordFields } from '@/components/admin/PasswordInput';
import UsernameInput from '@/components/admin/UsernameInput';
import VerifyEmailForm from '@/components/admin/VerifyEmailForm';
import { newPasswordProblem } from '@/lib/passwordPolicy';
import { usernameProblem } from '@/lib/username';

export default function SignupForm() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null);

  function toDashboard() {
    router.replace('/dashboard');
    router.refresh();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = usernameProblem(username) ?? newPasswordProblem(password, confirmation);
    if (problem) return setError(problem);

    setError('');
    setBusy(true);
    const address = email.trim().toLowerCase();
    const result = await postJson('/api/auth/signup', { username, email: address, password });
    setBusy(false);
    if (!result.ok) return setError(result.error);
    if ((result.data as { needsConfirmation?: boolean }).needsConfirmation) setConfirmEmail(address);
    else toDashboard();
  }

  if (confirmEmail)
    return <VerifyEmailForm email={confirmEmail} password={password} onVerified={toDashboard} />;

  const errorId = error ? 'signup-error' : undefined;
  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <UsernameInput
        value={username}
        onChange={setUsername}
        autoFocus
        checkAvailability
        describedBy={errorId}
      />
      <EmailInput value={email} onChange={setEmail} describedBy={errorId} />
      <NewPasswordFields
        signup
        password={password}
        confirmation={confirmation}
        onPasswordChange={setPassword}
        onConfirmationChange={setConfirmation}
        describedBy={errorId}
      />
      {error && (
        <FormAlert tone="error" id={errorId}>
          {error}
        </FormAlert>
      )}
      <button
        type="submit"
        disabled={busy || !username || !email || !password || !confirmation}
        className={authButton}
      >
        {busy ? 'Creating account…' : 'Create account'}
      </button>
    </form>
  );
}
