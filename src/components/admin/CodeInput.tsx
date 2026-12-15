'use client';

import { inputClass } from '@/components/admin/fields';
import { CODE_LENGTH, normalizeCode } from '@/lib/passwordPolicy';

type Props = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
  describedBy?: string;
};

/** A field for a code from an email. Phones offer the code from the email or SMS keyboard. */
export default function CodeInput({ id, value, onChange, autoFocus, describedBy }: Props) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-slate-300">
        {CODE_LENGTH}-digit code
      </label>
      <input
        id={id}
        name={id}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        required
        autoFocus={autoFocus}
        maxLength={CODE_LENGTH + 2}
        value={value}
        onChange={(event) =>
          onChange(normalizeCode(event.target.value).replace(/\D/g, '').slice(0, CODE_LENGTH))
        }
        placeholder={'0'.repeat(CODE_LENGTH)}
        aria-describedby={describedBy}
        className={`${inputClass} text-center font-mono text-2xl tracking-[0.5em]`}
      />
    </div>
  );
}
