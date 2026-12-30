import { useEffect, useRef } from 'react';

/**
 * For a controlled text box: takes over what was typed, or filled in by a password manager, before
 * the page's code had loaded. Without this the box looks full while the form believes it is empty.
 */
export function useEarlyInput(value: string, onChange: (value: string) => void) {
  const input = useRef<HTMLInputElement>(null);
  const first = useRef({ value, onChange });
  useEffect(() => {
    const typed = input.current?.value ?? '';
    if (typed !== first.current.value) first.current.onChange(typed);
  }, []);
  return input;
}
