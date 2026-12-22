'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { postJson } from '@/components/admin/api';
import { FormAlert, authButton } from '@/components/admin/AuthCard';
import { inputClass } from '@/components/admin/fields';
import UsernameInput from '@/components/admin/UsernameInput';
import { usernameProblem } from '@/lib/username';

/** First visit to the dashboard: enter a name and pick the username that becomes the address. */
export default function SetupForm({ suggested }: { suggested: string }) {
  const router = useRouter();
  const [username, setUsername] = useState(suggested);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = name.trim() ? usernameProblem(username) : 'Enter your name';
    if (problem) return setError(problem);

    setError('');
    setBusy(true);
    const result = await postJson('/api/portfolio', { username, name });
    setBusy(false);
    if (result.status === 401) return router.replace('/login');
    if (!result.ok) return setError(result.error);
    router.refresh();
  }

  const errorId = error ? 'setup-error' : undefined;
  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <p className="text-slate-300">
        Enter your name and choose the address for your portfolio. You&apos;ll fill it in next, and it stays
        private until you publish it.
      </p>
      <div>
        <label htmlFor="full-name" className="mb-2 block text-sm font-medium text-slate-300">
          Your name
        </label>
        <input
          id="full-name"
          name="name"
          type="text"
          autoComplete="name"
          required
          autoFocus
          maxLength={100}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Priya Sharma"
          aria-describedby={errorId}
          className={inputClass}
        />
      </div>
      <UsernameInput value={username} onChange={setUsername} checkAvailability describedBy={errorId} />
      {error && (
        <FormAlert tone="error" id={errorId}>
          {error}
        </FormAlert>
      )}
      <button type="submit" disabled={busy || !username || !name.trim()} className={authButton}>
        {busy ? 'Creating…' : 'Create my portfolio'}
      </button>
    </form>
  );
}
