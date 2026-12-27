'use client';

import type { ReactNode } from 'react';
import ChangePasswordForm from '@/components/admin/ChangePasswordForm';
import ChangeUsernameForm from '@/components/admin/ChangeUsernameForm';
import DeleteAccountForm from '@/components/admin/DeleteAccountForm';
import { SectionTitle } from '@/components/admin/fields';

type Props = {
  email: string;
  username: string;
  getVersion: () => string;
  onUsernameChange: (username: string, version: string) => void;
};

/** The owner's login and address. Each form saves by itself, apart from the portfolio's content. */
export default function SettingsPanel({ email, username, getVersion, onUsernameChange }: Props) {
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <SectionTitle>Settings</SectionTitle>
        <p className="mt-2 break-words text-slate-400">
          Only you can see this page. You are logged in as{' '}
          <span className="font-medium text-slate-200">{email}</span>.
        </p>
      </div>
      <div className="space-y-4">
        <Option
          title="Change password"
          about="Choose a new password for your account"
          icon="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3"
        >
          <ChangePasswordForm />
        </Option>
        <Option
          title="Change username"
          about={`Your portfolio is at /${username}`}
          icon="M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.7-5.7l-1.3 1.3M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.7 5.7l1.3-1.3"
        >
          <ChangeUsernameForm current={username} getVersion={getVersion} onChanged={onUsernameChange} />
        </Option>
        <Option
          title="Delete account"
          about="Remove your account and portfolio forever"
          icon="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"
          danger
        >
          <DeleteAccountForm />
        </Option>
      </div>
    </div>
  );
}

/** One line that opens to show its form. They share a name, so opening one closes the others. */
function Option({
  title,
  about,
  icon,
  danger = false,
  children,
}: {
  title: string;
  about: string;
  icon: string;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <details
      name="settings"
      className="setting group rounded-2xl border border-white/10 bg-surface shadow-md shadow-shade/10 transition-shadow open:shadow-lg open:shadow-shade/25"
    >
      <summary className="flex cursor-pointer list-none items-center gap-4 rounded-2xl p-4 transition-colors hover:bg-amber-500/5 sm:p-5 [&::-webkit-details-marker]:hidden">
        <span
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
            danger ? 'bg-red-500/10 text-red-400' : 'bg-amber-500/10 text-amber-300'
          }`}
        >
          <Drawing path={icon} />
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block text-lg font-semibold ${danger ? 'text-red-300' : 'text-slate-100'}`}>
            {title}
          </span>
          <span className="block break-words text-sm text-slate-400">{about}</span>
        </span>
        <span className="shrink-0 text-slate-400 transition-transform duration-300 group-open:rotate-180">
          <Drawing path="m6 9 6 6 6-6" />
        </span>
      </summary>
      <div className="border-t border-white/10 p-4 sm:p-6">
        <div className="max-w-lg">{children}</div>
      </div>
    </details>
  );
}

function Drawing({ path }: { path: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="h-6 w-6"
    >
      <path d={path} />
    </svg>
  );
}
