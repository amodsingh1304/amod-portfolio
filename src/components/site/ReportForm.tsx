'use client';

import { useState, type FormEvent } from 'react';
import { postJson } from '@/components/admin/api';
import { FormAlert, authButton } from '@/components/admin/AuthCard';
import { inputClass } from '@/components/admin/fields';
import { CONTACT_LIMITS, REPORT_REASONS, type ReportReason } from '@/lib/constants';
import { USERNAME_MAX } from '@/lib/username';

const labelClass = 'mb-2 block text-sm font-medium text-slate-300';

/** Reports a profile, or asks about one's own account. */
export default function ReportForm({
  initialProfile,
  initialReason,
}: {
  initialProfile: string;
  initialReason: ReportReason['id'] | '';
}) {
  const [reasonId, setReasonId] = useState<string>(initialReason);
  const [error, setError] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const reason = REPORT_REASONS.find(({ id }) => id === reasonId);
  const aboutProfile = reason?.aboutProfile ?? true;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setState('sending');
    const result = await postJson('/api/report', Object.fromEntries(new FormData(event.currentTarget)));
    setState(result.ok ? 'sent' : 'idle');
    if (!result.ok) setError(result.error);
  }

  if (state === 'sent') {
    return (
      <FormAlert tone="success">
        Thank you. We have received your message{aboutProfile ? ' and will look at the profile' : ''}.
      </FormAlert>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label htmlFor="report-reason" className={labelClass}>
          What is it about?
        </label>
        <select
          id="report-reason"
          name="reason"
          required
          value={reasonId}
          onChange={(event) => setReasonId(event.target.value)}
          className={inputClass}
        >
          <option value="">Choose one</option>
          <optgroup label="A profile">
            {REPORT_REASONS.filter((entry) => entry.aboutProfile).map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </optgroup>
          <optgroup label="My account">
            {REPORT_REASONS.filter((entry) => !entry.aboutProfile).map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </optgroup>
        </select>
      </div>
      {aboutProfile && (
        <div>
          <label htmlFor="report-profile" className={labelClass}>
            Username of the profile
          </label>
          <input
            id="report-profile"
            name="profile"
            type="text"
            required
            autoCapitalize="none"
            spellCheck={false}
            maxLength={USERNAME_MAX}
            defaultValue={initialProfile}
            aria-describedby="report-profile-hint"
            className={inputClass}
          />
          <p id="report-profile-hint" className="mt-1 text-xs text-slate-400">
            The last part of its address, after the /
          </p>
        </div>
      )}
      <div>
        <label htmlFor="report-details" className={labelClass}>
          {aboutProfile ? 'What is wrong?' : 'Your message'}
        </label>
        <textarea
          id="report-details"
          name="details"
          required
          rows={5}
          maxLength={CONTACT_LIMITS.message}
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor="report-email" className={labelClass}>
          Your email{aboutProfile ? ' (optional)' : ''}
        </label>
        <input
          id="report-email"
          name="email"
          type="email"
          autoComplete="email"
          required={!aboutProfile}
          maxLength={CONTACT_LIMITS.email}
          aria-describedby="report-email-hint"
          className={inputClass}
        />
        <p id="report-email-hint" className="mt-1 text-xs text-slate-400">
          {aboutProfile
            ? 'Only so we can answer you. The profile’s owner never sees it.'
            : 'The email you log in with, so we can find your account and answer you.'}
        </p>
      </div>

      {/* Spam trap: hidden from people and assistive tech, filled in by naive bots. */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="report-website">Website</label>
        <input id="report-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      {error && <FormAlert tone="error">{error}</FormAlert>}
      <button type="submit" disabled={state === 'sending'} className={authButton}>
        {state === 'sending' ? 'Sending…' : 'Send'}
      </button>
    </form>
  );
}
