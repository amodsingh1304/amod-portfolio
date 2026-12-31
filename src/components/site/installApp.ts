'use client';

import { useSyncExternalStore } from 'react';

/** Chrome, Edge and Android browsers send this when the site can be installed. */
type InstallEvent = Event & { prompt(): Promise<unknown> };

/** `ready`: a button can install it. `ios`: iPhones and iPads only allow it from the Share menu. */
export type InstallState = 'installed' | 'ready' | 'ios' | 'unavailable';

let waiting: InstallEvent | null = null;
let installed = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

// The browser sends it once, soon after the page opens, so it is kept until a button needs it.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    waiting = event as InstallEvent;
    changed();
  });
  window.addEventListener('appinstalled', () => {
    waiting = null;
    installed = true;
    changed();
  });
}

function currentState(): InstallState {
  if (installed || window.matchMedia('(display-mode: standalone)').matches) return 'installed';
  if (waiting) return 'ready';
  // An iPad says it is a Mac, but a Mac has no touch screen.
  const isIos =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);
  return isIos ? 'ios' : 'unavailable';
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const useInstallState = () => useSyncExternalStore(subscribe, currentState, () => 'unavailable');

/** Opens the browser's own question. It can be asked only once per page. */
export async function installApp() {
  const event = waiting;
  waiting = null;
  await event?.prompt();
  changed();
}
