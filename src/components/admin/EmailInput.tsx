'use client';

import { inputClass } from '@/components/admin/fields';
import { useEarlyInput } from '@/components/admin/useEarlyInput';
import { CONTACT_LIMITS } from '@/lib/constants';

type Props = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
  describedBy?: string;
};

export default function EmailInput({ id = 'email', value, onChange, autoFocus, describedBy }: Props) {
  const input = useEarlyInput(value, onChange);
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-slate-300">
        Email
      </label>
      <input
        ref={input}
        id={id}
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        autoFocus={autoFocus}
        maxLength={CONTACT_LIMITS.email}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="you@example.com"
        aria-describedby={describedBy}
        className={inputClass}
      />
    </div>
  );
}
