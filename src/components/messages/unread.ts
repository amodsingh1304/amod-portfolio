'use client';

import { useEffect, useSyncExternalStore } from 'react';

// One count shared by the side bar and the phone menu, so a page asks the server only once.
let count = 0;
let asked = 0;
const listeners = new Set<() => void>();

export async function refreshUnread(): Promise<void> {
  asked = Date.now();
  try {
    const response = await fetch('/api/messages/unread');
    count = response.ok ? Number(((await response.json()) as { unread?: number }).unread) || 0 : 0;
  } catch {
    return; // Offline: keep the last number.
  }
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** How many conversations have something new. Asks again when the person returns to the page. */
export function useUnread(signedIn: boolean): number {
  useEffect(() => {
    if (!signedIn) return;
    const refresh = () => {
      if (document.visibilityState === 'visible' && Date.now() - asked > 5000) void refreshUnread();
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [signedIn]);
  const unread = useSyncExternalStore(
    subscribe,
    () => count,
    () => 0,
  );
  return signedIn ? unread : 0;
}
