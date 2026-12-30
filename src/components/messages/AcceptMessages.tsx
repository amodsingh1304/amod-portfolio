'use client';

import { useState } from 'react';
import { postJson } from '@/components/admin/api';

/** Whether new people may write. Saved as soon as it is switched. */
export default function AcceptMessages({ initial }: { initial: boolean }) {
  const [accepts, setAccepts] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function change(next: boolean) {
    setAccepts(next);
    setSaving(true);
    setError('');
    const result = await postJson('/api/messages/settings', { accepts: next });
    setSaving(false);
    if (result.ok) return;
    setAccepts(!next);
    setError(result.error);
  }

  return (
    <div className="rounded-2xl border border-white/10 bg-surface p-4">
      <label className="flex cursor-pointer items-center justify-between gap-4 font-medium text-stone-200">
        Let new people message me
        <input
          type="checkbox"
          className="switch"
          checked={accepts}
          disabled={saving}
          onChange={(event) => void change(event.target.checked)}
        />
      </label>
      <p className="mt-1 text-sm text-stone-400">
        {accepts
          ? 'Your card in Published profiles has a Message button.'
          : 'Only people you already talk to can write to you.'}
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}
