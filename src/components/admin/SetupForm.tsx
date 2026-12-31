'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { postJson } from '@/components/admin/api';
import { FormAlert, authButton } from '@/components/admin/AuthCard';
import { TextField, inputClass } from '@/components/admin/fields';
import UsernameInput from '@/components/admin/UsernameInput';
import { CATEGORIES } from '@/lib/content/categories';
import { CATEGORY_IDS, type Category } from '@/lib/content/schema';
import { usernameProblem } from '@/lib/username';

type Props = {
  /** The username chosen at sign-up, if any. */
  initialUsername: string;
  /** Whether that one cannot be used, so another is needed. */
  askUsername: boolean;
  resumeFillEnabled: boolean;
};

/** First visit to the dashboard: enter a name and pick a category. */
export default function SetupForm({ initialUsername, askUsername, resumeFillEnabled }: Props) {
  const router = useRouter();
  const [username, setUsername] = useState(initialUsername);
  const [showUsername, setShowUsername] = useState(askUsername);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Category | null>(null);
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = !name.trim()
      ? 'Enter your name'
      : !category
        ? 'Choose what you do'
        : usernameProblem(username);
    if (problem) return setError(problem);

    setError('');
    setBusy(true);
    const result = await postJson('/api/portfolio', {
      username,
      name,
      category,
      title: category === 'other' ? title : '',
    });
    setBusy(false);
    if (result.status === 401) return router.replace('/login');
    // Someone took the username a moment ago: let them choose another.
    if (result.status === 409) setShowUsername(true);
    if (!result.ok) return setError(result.error);
    router.refresh();
  }

  const errorId = error ? 'setup-error' : undefined;
  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <p className="text-slate-300">
        Tell us what you do and we&apos;ll set up the right sections.{' '}
        {resumeFillEnabled
          ? 'Next, you can upload your resume and AI fills them in, or type them yourself.'
          : 'You’ll fill them in next.'}{' '}
        Your portfolio stays private until you publish it.
      </p>
      <div>
        <label htmlFor="full-name" className="mb-2 block text-sm font-medium text-slate-300">
          Your name
        </label>
        <input
          id="full-name"
          name="name"
          type="text"
          autoComplete="name"
          required
          autoFocus
          maxLength={100}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Your full name"
          aria-describedby={errorId}
          className={inputClass}
        />
      </div>
      <fieldset>
        <legend className="mb-2 block text-sm font-medium text-slate-300">What do you do?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {CATEGORY_IDS.map((id) => {
            const { label, examples, sections } = CATEGORIES[id];
            return (
              <label
                key={id}
                className="cursor-pointer rounded-xl border border-slate-700 bg-surface p-4 transition focus-within:ring-2 focus-within:ring-amber-500/50 hover:border-slate-500 has-[:checked]:border-amber-500 has-[:checked]:bg-amber-500/10"
              >
                <span className="flex items-center gap-3 font-semibold text-slate-100">
                  <input
                    type="radio"
                    name="category"
                    value={id}
                    checked={category === id}
                    onChange={() => setCategory(id)}
                    aria-labelledby={`category-${id}-label`}
                    aria-describedby={`category-${id}`}
                    className="h-4 w-4 accent-amber-500"
                  />
                  <span id={`category-${id}-label`}>{label}</span>
                </span>
                <span id={`category-${id}`} className="mt-1 block text-sm text-slate-400">
                  {examples}
                  <span className="mt-2 block text-xs text-amber-200/80">
                    {sections.map((section) => section.title).join(' · ')}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Everyone also gets About, Resume and Contact. You can add, rename or remove sections at any time.
        </p>
      </fieldset>
      {category === 'other' && (
        <TextField
          label="Your job title"
          value={title}
          maxLength={200}
          placeholder="Chef"
          onChange={setTitle}
        />
      )}
      {showUsername && (
        <UsernameInput value={username} onChange={setUsername} checkAvailability describedBy={errorId} />
      )}
      {error && (
        <FormAlert tone="error" id={errorId}>
          {error}
        </FormAlert>
      )}
      <button type="submit" disabled={busy || !username || !name.trim() || !category} className={authButton}>
        {busy ? 'Creating…' : 'Create my portfolio'}
      </button>
    </form>
  );
}
