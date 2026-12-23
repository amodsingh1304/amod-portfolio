'use client';

import { useId, type ChangeEvent, type ReactNode } from 'react';
import { UploadIcon } from '@/components/ui/icons';

export const inputClass =
  'w-full rounded-xl border border-slate-700 bg-surface-deep px-4 py-2.5 text-slate-100 placeholder:text-slate-500 transition focus:border-amber-500/60 focus:outline-none focus:ring-2 focus:ring-amber-500/30';
const labelClass = 'mb-2 block text-sm font-medium text-slate-300';
const hintClass = 'mt-1 text-xs text-slate-400';
export const linkButton = 'text-sm font-medium text-amber-400 hover:text-amber-300 disabled:opacity-40';
export const dangerButton = 'text-sm font-medium text-red-400 hover:text-red-300 disabled:opacity-40';

export function Panel({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-surface p-5 shadow-md shadow-shade/10 sm:p-6">
      {title && <h3 className="mb-4 text-lg font-semibold text-slate-100">{title}</h3>}
      {children}
    </div>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-3xl font-bold tracking-tight text-white">{children}</h2>;
}

type ToggleProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Beside a field that already has a name: shows only "Shown" or "Hidden". */
  compact?: boolean;
};

/** An on/off switch. */
export function Toggle({ label, checked, onChange, compact }: ToggleProps) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-3 text-slate-200">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="switch"
      />
      {compact ? (
        <>
          <span className="sr-only">{label}</span>
          <span aria-hidden="true" className="order-first text-sm text-slate-400">
            {checked ? 'Shown' : 'Hidden'}
          </span>
        </>
      ) : (
        <span>{label}</span>
      )}
    </label>
  );
}

type TextFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'email' | 'url';
  placeholder?: string;
  hint?: string;
  maxLength?: number;
  rows?: number;
  /** A switch at the end of the label's line, such as whether visitors see this. */
  aside?: ReactNode;
};

/** A labelled input, or a textarea when `rows` is given. */
export function TextField({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  hint,
  maxLength,
  rows,
  aside,
}: TextFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const shared = {
    id,
    value,
    placeholder,
    maxLength,
    className: inputClass,
    'aria-describedby': hint ? hintId : undefined,
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-4">
        <label htmlFor={id} className="block text-sm font-medium text-slate-300">
          {label}
        </label>
        {aside}
      </div>
      {rows ? (
        <textarea {...shared} rows={rows} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <input {...shared} type={type} onChange={(event) => onChange(event.target.value)} />
      )}
      {hint && (
        <p id={hintId} className={hintClass}>
          {hint}
        </p>
      )}
    </div>
  );
}

type LinesFieldProps = {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  rows?: number;
};

/** One entry per line. Blank lines are removed when the content is saved. */
export function LinesField({ label, values, onChange, rows = 5 }: LinesFieldProps) {
  return (
    <TextField
      label={`${label} (one per line)`}
      value={values.join('\n')}
      onChange={(text) => onChange(text.split('\n'))}
      rows={rows}
    />
  );
}

type ListFieldProps = {
  label: string;
  itemLabel: string;
  values: string[];
  onChange: (values: string[]) => void;
  maxLength?: number;
};

/** A list of short entries, each with its own input and remove button. */
export function ListField({ label, itemLabel, values, onChange, maxLength = 100 }: ListFieldProps) {
  const id = useId();
  return (
    <fieldset>
      <legend className={labelClass}>{label}</legend>
      <ul className="space-y-2">
        {values.map((value, index) => (
          // Index keys are safe here: inputs are controlled and hold no state of their own.
          <li key={index} className="flex items-center gap-2">
            <input
              id={`${id}-${index}`}
              value={value}
              maxLength={maxLength}
              aria-label={`${itemLabel} ${index + 1}`}
              onChange={(event) => onChange(values.map((v, i) => (i === index ? event.target.value : v)))}
              className={inputClass}
            />
            <button
              type="button"
              onClick={() => onChange(values.filter((_, i) => i !== index))}
              aria-label={`Remove ${itemLabel.toLowerCase()} ${index + 1}`}
              className="rounded-md px-2 text-xl leading-none text-red-400 hover:text-red-300"
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => onChange([...values, ''])} className={`mt-3 ${linkButton}`}>
        + Add {itemLabel.toLowerCase()}
      </button>
    </fieldset>
  );
}

type FileFieldProps = {
  /** Left out when the button says it all. */
  label?: string;
  /** The words on the button. */
  action: string;
  /** Shown beside the button. */
  extra?: ReactNode;
  accept: string;
  onFile: (file: File) => Promise<void>;
  disabled?: boolean;
  hint?: string;
};

export function FileField({ label, action, extra, accept, onFile, disabled, hint }: FileFieldProps) {
  const id = useId();

  async function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      await onFile(file);
    } finally {
      input.value = '';
    }
  }

  return (
    <div>
      {label && (
        <label htmlFor={id} className={labelClass}>
          {label}
        </label>
      )}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <input
          id={id}
          type="file"
          accept={accept}
          disabled={disabled}
          onChange={handleChange}
          className="peer sr-only"
        />
        <label
          htmlFor={id}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-amber-500/40 bg-amber-500/10 px-5 py-2.5 font-semibold text-amber-300 transition-colors hover:bg-amber-500/20 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-amber-500 peer-disabled:cursor-not-allowed peer-disabled:opacity-50"
        >
          <UploadIcon className="h-5 w-5" />
          {action}
        </label>
        {extra}
      </div>
      {hint && <p className="mt-2 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}

type ItemCardProps = {
  title: string;
  visible: boolean;
  onVisibleChange: (visible: boolean) => void;
  onRemove?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  children: ReactNode;
};

/** A repeatable item (skill category, job, project) with show/move/remove controls. */
export function ItemCard({
  title,
  visible,
  onVisibleChange,
  onRemove,
  onMoveUp,
  onMoveDown,
  children,
}: ItemCardProps) {
  return (
    <li className="rounded-2xl border border-white/10 bg-surface p-5 shadow-md shadow-shade/10 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Toggle label="Show on site" checked={visible} onChange={onVisibleChange} />
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onMoveUp}
            disabled={!onMoveUp}
            className={linkButton}
            aria-label={`Move ${title} up`}
          >
            ↑ Up
          </button>
          <button
            type="button"
            onClick={onMoveDown}
            disabled={!onMoveDown}
            className={linkButton}
            aria-label={`Move ${title} down`}
          >
            ↓ Down
          </button>
          {onRemove && (
            <button type="button" onClick={onRemove} className={dangerButton} aria-label={`Remove ${title}`}>
              Remove
            </button>
          )}
        </div>
      </div>
      <div className="space-y-4">{children}</div>
    </li>
  );
}

export function AddButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full rounded-xl border-2 border-dashed border-slate-700 py-3 font-medium text-slate-400 transition-colors hover:border-amber-500/60 hover:text-amber-300"
    >
      {children}
    </button>
  );
}
