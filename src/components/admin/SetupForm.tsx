'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { postJson } from '@/components/admin/api';
import { FormAlert, authButton } from '@/components/admin/AuthCard';
import UsernameInput from '@/components/admin/UsernameInput';
import { usernameProblem } from '@/lib/username';

/** First visit to the dashboard: pick the username that becomes the portfolio's address. */
export default function SetupForm({ suggested }: { suggested: string }) {
  const router = useRouter();
  const [username, setUsername] = useState(suggested);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = usernameProblem(username);
    if (problem) return setError(problem);

    setError('');
    setBusy(true);
    const result = await postJson('/api/portfolio', { username });
    setBusy(false);
    if (result.status === 401) return router.replace('/login');
    if (!result.ok) return setError(result.error);
    router.refresh();
  }

  const errorId = error ? 'setup-error' : undefined;
  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <p className="text-slate-300">
        Choose the address for your portfolio. You&apos;ll fill it in next, and it stays private until you
        publish it.
      </p>
      <UsernameInput
        value={username}
        onChange={setUsername}
        autoFocus
        checkAvailability
        describedBy={errorId}
      />
      {error && (
        <FormAlert tone="error" id={errorId}>
          {error}
        </FormAlert>
      )}
      <button type="submit" disabled={busy || !username} className={authButton}>
        {busy ? 'Creating…' : 'Create my portfolio'}
      </button>
    </form>
  );
}
