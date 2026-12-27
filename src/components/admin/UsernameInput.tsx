'use client';

import { useEffect, useState } from 'react';
import { inputClass } from '@/components/admin/fields';
import { useOrigin } from '@/components/admin/useOrigin';
import { USERNAME_MAX, normalizeUsername, usernameProblem } from '@/lib/username';

type Props = {
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
  describedBy?: string;
  /** Ask the server, as the user types, whether the name is free. */
  checkAvailability?: boolean;
  /** The user's own current username, which counts as available. */
  current?: string;
};

type Status = { state: 'idle' | 'checking' | 'available' | 'unavailable'; message: string };

/** Debounced "is this username free?" check. Local rules answer at once; the server decides the rest. */
function useAvailability(value: string, enabled: boolean, current: string | undefined): Status {
  const username = normalizeUsername(value);
  const skip = !enabled || !username || username === current;
  const problem = skip ? null : usernameProblem(username);
  const [answer, setAnswer] = useState<{ name: string; available: boolean; message: string } | null>(null);

  useEffect(() => {
    if (skip || problem) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/portfolio/username?name=${encodeURIComponent(username)}`, { signal: controller.signal })
        .then((response) => (response.ok ? response.json() : null))
        .then((body: { available?: boolean; problem?: string | null } | null) => {
          if (body) {
            setAnswer({
              name: username,
              available: Boolean(body.available),
              message: body.available ? 'Available' : (body.problem ?? 'Not available'),
            });
          }
        })
        .catch(() => {});
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [username, skip, problem]);

  if (skip) return { state: 'idle', message: '' };
  if (problem) return { state: 'unavailable', message: problem };
  if (answer?.name !== username) return { state: 'checking', message: 'Checking…' };
  return { state: answer.available ? 'available' : 'unavailable', message: answer.message };
}

const STATUS_CLASS: Record<Status['state'], string> = {
  idle: 'text-slate-400',
  checking: 'text-slate-400',
  available: 'text-emerald-400',
  unavailable: 'text-amber-300',
};

/** The username field, showing the address it becomes. */
export default function UsernameInput({
  value,
  onChange,
  autoFocus,
  describedBy,
  checkAvailability = false,
  current,
}: Props) {
  const host = useOrigin().replace(/^https?:\/\//, '');
  const status = useAvailability(value, checkAvailability, current);
  return (
    <div>
      <label htmlFor="username" className="mb-2 block text-sm font-medium text-slate-300">
        Username
      </label>
      <input
        id="username"
        name="username"
        type="text"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        autoFocus={autoFocus}
        maxLength={USERNAME_MAX}
        value={value}
        onChange={(event) => onChange(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
        placeholder="your-name"
        aria-describedby={['username-hint', 'username-status', describedBy].filter(Boolean).join(' ')}
        className={inputClass}
      />
      <p id="username-hint" className="mt-1.5 text-xs text-slate-400">
        Your portfolio address: {host}/{value || 'your-name'}
      </p>
      <p id="username-status" aria-live="polite" className={`mt-1 text-xs ${STATUS_CLASS[status.state]}`}>
        {status.state === 'available' ? '✓ ' : ''}
        {status.message}
      </p>
    </div>
  );
}
