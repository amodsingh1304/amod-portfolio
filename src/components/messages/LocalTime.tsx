'use client';

import { useSyncExternalStore } from 'react';

const never = () => () => undefined;

/** A date and time in the reader's own time zone, which only their browser knows. */
export default function LocalTime({ at, className }: { at: string; className?: string }) {
  const text = useSyncExternalStore(
    never,
    () => {
      const date = new Date(at);
      const today = date.toDateString() === new Date().toDateString();
      const time: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };
      return today
        ? date.toLocaleTimeString([], time)
        : date.toLocaleString([], { day: 'numeric', month: 'short', ...time });
    },
    () => '',
  );
  return (
    <time dateTime={at} className={className}>
      {text}
    </time>
  );
}
