'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { postJson } from '@/components/admin/api';
import { FormAlert, authButton } from '@/components/admin/AuthCard';
import PasswordInput from '@/components/admin/PasswordInput';

export default function LoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setLoading(true);

    const result = await postJson('/api/auth/login', { password });
    if (result.ok) {
      router.replace('/admin/dashboard');
      router.refresh();
      return;
    }
    setError(result.error);
    setLoading(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <PasswordInput
        id="password"
        label="Password"
        value={password}
        onChange={setPassword}
        autoComplete="current-password"
        autoFocus
        placeholder="Enter admin password"
        invalid={Boolean(error)}
        describedBy={error ? 'login-error' : undefined}
      />

      {error && (
        <FormAlert tone="error" id="login-error">
          {error}
        </FormAlert>
      )}

      <button type="submit" disabled={loading || !password} className={authButton}>
        {loading ? 'Logging in…' : 'Log in'}
      </button>
    </form>
  );
}
