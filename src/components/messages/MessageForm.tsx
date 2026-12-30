'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { postJson } from '@/components/admin/api';
import { FormAlert } from '@/components/admin/AuthCard';
import { inputClass } from '@/components/admin/fields';
import { CloseIcon } from '@/components/ui/icons';
import { MESSAGE_LIMITS } from '@/lib/constants';
import type { Quote } from '@/lib/messages';

/** Writes in a conversation, or a first message to someone. */
export default function MessageForm({
  target,
  name,
  onSent,
  autoFocus,
  replyTo = null,
  onCancelReply,
}: {
  target: { conversation: string } | { to: string };
  name: string;
  /** Called with the conversation's id. */
  onSent: (conversation: string) => void;
  autoFocus?: boolean;
  /** The message being answered. */
  replyTo?: Quote | null;
  onCancelReply?: () => void;
}) {
  const box = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (replyTo) box.current?.focus();
  }, [replyTo]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setError('');
    const result = await postJson('/api/messages', { ...target, body: text, replyTo: replyTo?.id });
    setSending(false);
    if (!result.ok) return setError(result.error);
    setText('');
    onSent(String(result.data.conversation));
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 border-t border-white/10 p-4 sm:p-5">
      {error && <FormAlert tone="error">{error}</FormAlert>}
      {replyTo && (
        <div className="flex items-center gap-2 rounded-xl border-l-4 border-amber-500 bg-amber-500/10 py-2 pl-3 pr-1">
          <p className="min-w-0 flex-1 text-sm">
            <span className="block font-semibold text-amber-400">
              Replying to {replyTo.mine ? 'yourself' : name}
            </span>
            <span className="block truncate text-stone-300">{replyTo.body}</span>
          </p>
          <button
            type="button"
            onClick={onCancelReply}
            aria-label="Cancel reply"
            className="shrink-0 rounded-full p-2 text-stone-300 transition-colors hover:bg-amber-500/10"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>
      )}
      <div className="flex items-end gap-3">
        <textarea
          ref={box}
          aria-label={`Message to ${name}`}
          placeholder="Write a message"
          rows={2}
          autoFocus={autoFocus}
          required
          maxLength={MESSAGE_LIMITS.body}
          value={text}
          onChange={(event) => setText(event.target.value)}
          className={`${inputClass} min-w-0 flex-1 resize-none [field-sizing:content] max-h-40`}
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          className="gloss sheen shrink-0 rounded-full px-5 py-2.5 font-semibold text-pure transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {sending ? 'Sending…' : 'Send'}
        </button>
      </div>
    </form>
  );
}
