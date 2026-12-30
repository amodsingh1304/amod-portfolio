'use client';

import { useCallback, useState } from 'react';
import ImageLightbox from '@/components/site/ImageLightbox';
import { initialsOf } from '@/lib/content/view';

const frame = 'rounded-full shadow-xl shadow-shade/40 ring-4 ring-canvas';

/** The large photo in a portfolio, which opens in full on a click; initials when there is none. */
export default function ProfilePhoto({
  src,
  name,
  className,
}: {
  src: string | null;
  name: string;
  className: string;
}) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  if (!src) {
    return (
      <span
        aria-hidden="true"
        className={`${frame} ${className} flex items-center justify-center bg-surface text-4xl font-bold text-amber-300`}
      >
        {initialsOf(name)}
      </span>
    );
  }
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={`View ${name}'s photo`}
        className="block rounded-full"
      >
        <img src={src} alt="" className={`${frame} ${className} bg-surface object-cover`} />
      </button>
      {open && <ImageLightbox src={src} alt={name} onClose={close} />}
    </>
  );
}
