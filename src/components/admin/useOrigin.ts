import { useSyncExternalStore } from 'react';

const never = () => () => {};

/** This site's address, such as https://example.com. Empty until loaded: the server doesn't know it. */
export function useOrigin(): string {
  return useSyncExternalStore(
    never,
    () => window.location.origin,
    () => '',
  );
}
