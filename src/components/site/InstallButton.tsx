'use client';

import Link from 'next/link';
import type { MouseEvent } from 'react';
import { installApp, useInstallState } from '@/components/site/installApp';

type Props = {
  className?: string;
  /** Where the browser cannot install it from a button, link to the steps instead of showing nothing. */
  linkToSteps?: boolean;
  /** Runs when that link is followed. */
  onLeave?: (event: MouseEvent) => void;
};

/** Installs the site as an app, or says how to. Gone once it is installed. */
export default function InstallButton({ className = '', linkToSteps = false, onLeave }: Props) {
  const state = useInstallState();
  if (state === 'installed') return null;
  if (state === 'ios') {
    return (
      <p className={`text-sm text-stone-300 ${className}`}>
        <strong className="font-semibold text-white">Get the app:</strong> tap Share, then “Add to Home
        Screen”.
      </p>
    );
  }

  const look = `gloss inline-flex items-center justify-center gap-3 rounded-full px-6 py-3 font-semibold text-pure transition hover:brightness-110 ${className}`;
  if (state === 'ready') {
    return (
      <button type="button" onClick={installApp} className={look}>
        <DownloadIcon />
        Install app
      </button>
    );
  }
  return linkToSteps ? (
    <Link href="/about#app" onClick={onLeave} className={look}>
      <DownloadIcon />
      Install app
    </Link>
  ) : null;
}

function DownloadIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-5 w-5"
    >
      <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
    </svg>
  );
}
