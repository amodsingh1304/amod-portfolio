'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { postJson } from '@/components/admin/api';
import { FormAlert, authButton } from '@/components/admin/AuthCard';
import UsernameInput from '@/components/admin/UsernameInput';
import { normalizeUsername, usernameProblem } from '@/lib/username';

/** Moves the portfolio to a new address, after a warning that the old one stops working. */
export default function ChangeUsernameForm({
  current,
  getVersion,
  onChanged,
}: {
  current: string;
  /** The portfolio version being edited, when an editor is open. */
  getVersion?: () => string;
  /** Told the new username, and the version the portfolio now has. */
  onChanged?: (username: string, version: string) => void;
}) {
  const router = useRouter();
  const [username, setUsername] = useState(current);
  const [saved, setSaved] = useState(current);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const unchanged = normalizeUsername(username) === saved;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDone(false);
    const problem = usernameProblem(normalizeUsername(username));
    if (problem) return setError(problem);
    if (!window.confirm(`Move your portfolio to /${username}? Links to /${saved} will stop working.`)) return;

    setError('');
    setBusy(true);
    const result = await postJson('/api/portfolio/username', { username }, { version: getVersion?.() });
    setBusy(false);
    if (result.status === 401) return router.replace('/login');
    if (!result.ok) return setError(result.error);
    setSaved(String(result.data.username));
    setDone(true);
    onChanged?.(String(result.data.username), String(result.data.version));
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <UsernameInput
        value={username}
        onChange={setUsername}
        checkAvailability
        current={saved}
        describedBy={error ? 'username-error' : undefined}
      />
      {error && (
        <FormAlert tone="error" id="username-error">
          {error}
        </FormAlert>
      )}
      {done && <FormAlert tone="success">Your portfolio is now at /{saved}.</FormAlert>}
      <button type="submit" disabled={busy || unchanged} className={authButton}>
        {busy ? 'Changing…' : 'Change username'}
      </button>
    </form>
  );
}
