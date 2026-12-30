'use client';

import { useState } from 'react';
import { inputClass } from '@/components/admin/fields';
import { useEarlyInput } from '@/components/admin/useEarlyInput';
import { EyeIcon, EyeOffIcon } from '@/components/ui/icons';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@/lib/passwordPolicy';

type Props = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
  autoFocus?: boolean;
  placeholder?: string;
  hint?: string;
  maxLength?: number;
  invalid?: boolean;
  /** Id of an error message that also describes this field. */
  describedBy?: string;
};

/** A labelled password field with a show/hide toggle. */
export default function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
  autoFocus,
  placeholder,
  hint,
  maxLength,
  invalid,
  describedBy,
}: Props) {
  const input = useEarlyInput(value, onChange);
  const [shown, setShown] = useState(false);
  const hintId = hint ? `${id}-hint` : undefined;
  const describedByIds = [hintId, describedBy].filter(Boolean).join(' ') || undefined;
  const name = label.toLowerCase();

  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-slate-300">
        {label}
      </label>
      <div className="relative">
        <input
          ref={input}
          id={id}
          name={id}
          type={shown ? 'text' : 'password'}
          autoComplete={autoComplete}
          required
          autoFocus={autoFocus}
          maxLength={maxLength}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          aria-invalid={invalid || undefined}
          aria-describedby={describedByIds}
          className={`${inputClass} pr-12`}
        />
        <button
          type="button"
          onClick={() => setShown((current) => !current)}
          aria-label={shown ? `Hide ${name}` : `Show ${name}`}
          aria-pressed={shown}
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 transition-colors hover:text-slate-200"
        >
          {shown ? <EyeOffIcon className="h-5 w-5" /> : <EyeIcon className="h-5 w-5" />}
        </button>
      </div>
      {hint && (
        <p id={hintId} className="mt-1.5 text-xs text-slate-400">
          {hint}
        </p>
      )}
    </div>
  );
}

/** "New password" and "Confirm new password" (or "Password" when signing up), with the length rule as a hint. */
export function NewPasswordFields({
  password,
  confirmation,
  onPasswordChange,
  onConfirmationChange,
  autoFocus,
  describedBy,
  signup = false,
}: {
  password: string;
  confirmation: string;
  onPasswordChange: (value: string) => void;
  onConfirmationChange: (value: string) => void;
  autoFocus?: boolean;
  describedBy?: string;
  /** Labels for choosing a first password rather than replacing one. */
  signup?: boolean;
}) {
  return (
    <>
      <PasswordInput
        id="new-password"
        label={signup ? 'Password' : 'New password'}
        value={password}
        onChange={onPasswordChange}
        autoComplete="new-password"
        autoFocus={autoFocus}
        maxLength={PASSWORD_MAX_LENGTH}
        hint={`At least ${PASSWORD_MIN_LENGTH} characters. A few random words make a strong, memorable password.`}
        describedBy={describedBy}
      />
      <PasswordInput
        id="confirm-password"
        label={signup ? 'Confirm password' : 'Confirm new password'}
        value={confirmation}
        onChange={onConfirmationChange}
        autoComplete="new-password"
        maxLength={PASSWORD_MAX_LENGTH}
        describedBy={describedBy}
      />
    </>
  );
}
