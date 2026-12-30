'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import MessageForm from '@/components/messages/MessageForm';
import { CloseIcon, MailIcon } from '@/components/ui/icons';

/** On a profile card: opens a small box to write to that person without leaving the page. */
export default function MessageButton({ username, name }: { username: string; name: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [conversation, setConversation] = useState<string | null>(null);

  function show() {
    setConversation(null);
    setOpen(true);
    dialog.current?.showModal();
  }

  return (
    <>
      <button
        type="button"
        onClick={show}
        aria-haspopup="dialog"
        aria-label={`Message ${name}`}
        className="gloss relative z-10 flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[0.8125rem] font-semibold text-pure transition-[filter] hover:brightness-110"
      >
        <MailIcon className="h-4 w-4 shrink-0" />
        Message
      </button>
      <dialog
        ref={dialog}
        aria-label={`Send a message to ${name}`}
        onClose={() => setOpen(false)}
        // The dialog's own box is filled by its content, so a click on it is a click outside.
        onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
        className="w-[28rem] max-w-[calc(100vw-2rem)] rounded-3xl border border-white/10 bg-surface p-0 text-left text-stone-100 shadow-2xl shadow-shade/40 backdrop:bg-black/50"
      >
        {open && (
          <div>
            <div className="flex items-center justify-between gap-3 px-5 py-4">
              <h2 className="min-w-0 truncate text-lg font-semibold text-white">Message {name}</h2>
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                aria-label="Close"
                className="-mr-2 rounded-full p-2 text-stone-300 transition-colors hover:bg-amber-500/10"
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>
            {conversation ? (
              <div role="status" className="border-t border-white/10 p-5">
                <p className="font-medium text-stone-100">Your message was sent.</p>
                <Link
                  href={`/dashboard/messages/${conversation}`}
                  className="mt-2 inline-block font-semibold text-amber-400 hover:underline"
                >
                  Open the conversation
                </Link>
              </div>
            ) : (
              <MessageForm target={{ to: username }} name={name} onSent={setConversation} autoFocus />
            )}
          </div>
        )}
      </dialog>
    </>
  );
}
