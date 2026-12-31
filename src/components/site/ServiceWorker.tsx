'use client';

import { useEffect } from 'react';
// Loaded with every page, so the browser's offer to install is not missed.
import '@/components/site/installApp';

/** Turns on the offline page. Left out while developing, where it would only get in the way. */
export default function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker
      .register('/sw.js', { updateViaCache: 'none' })
      .catch((error: unknown) => console.warn('The offline page is not available:', error));
  }, []);
  return null;
}
