'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { LogoutIcon } from '@/components/ui/icons';

/** Ends the login and stays on the page. Phones have room for the symbol only. */
export default function LogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [refreshing, startTransition] = useTransition();

  async function logOut() {
    setBusy(true);
    const done = await fetch('/api/auth/logout', { method: 'POST' }).then(
      (response) => response.ok,
      () => false,
    );
    setBusy(false);
    if (done) startTransition(() => router.refresh());
    else window.alert('You are still logged in. Check your connection and try again.');
  }

  return (
    <button
      type="button"
      onClick={logOut}
      disabled={busy || refreshing}
      title="Log out"
      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-pure/50 outline-pure transition-colors duration-200 hover:border-pure hover:bg-pure/10 disabled:opacity-60 sm:h-10 sm:w-auto sm:px-5"
    >
      <LogoutIcon className="h-4 w-4 sm:hidden" />
      <span className="max-sm:sr-only">Log out</span>
    </button>
  );
}
