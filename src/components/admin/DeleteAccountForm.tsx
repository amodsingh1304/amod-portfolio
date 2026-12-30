'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { postJson } from '@/components/admin/api';
import { FormAlert } from '@/components/admin/AuthCard';
import { clearAllDrafts } from '@/components/admin/drafts';
import PasswordInput from '@/components/admin/PasswordInput';

/** Permanently deletes the account, its portfolio and its files, after the password and a confirm. */
export default function DeleteAccountForm() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !window.confirm('Delete your account, your portfolio and all uploaded files? This cannot be undone.')
    ) {
      return;
    }
    setError('');
    setBusy(true);
    const result = await postJson('/api/account', { password }, { method: 'DELETE' });
    setBusy(false);
    if (result.status === 401) return router.replace('/login');
    if (!result.ok) return setError(result.error);
    clearAllDrafts();
    router.replace('/');
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <p className="text-sm text-slate-400">
        This permanently deletes your account, your portfolio page, your private messages and every file you
        uploaded.
      </p>
      <PasswordInput
        id="delete-password"
        label="Password"
        value={password}
        onChange={setPassword}
        autoComplete="current-password"
        describedBy={error ? 'delete-error' : undefined}
      />
      {error && (
        <FormAlert tone="error" id="delete-error">
          {error}
        </FormAlert>
      )}
      <button
        type="submit"
        disabled={busy || !password}
        className="w-full rounded-lg border border-red-500/60 py-3 font-semibold text-red-300 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? 'Deleting…' : 'Delete my account'}
      </button>
    </form>
  );
}
