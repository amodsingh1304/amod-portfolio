'use client';

import { useModal } from '@/components/ui/useModal';
import { CloseIcon } from '@/components/ui/icons';

type Props = { src: string; alt: string; onClose: () => void };

export default function ImageLightbox({ src, alt, onClose }: Props) {
  const dialogRef = useModal<HTMLDivElement>(onClose);

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      tabIndex={-1}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-6"
      onClick={onClose}
    >
      <img
        src={src}
        alt={alt}
        className="max-h-[90vh] max-w-[90vw] rounded-lg"
        onClick={(event) => event.stopPropagation()}
      />
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        data-autofocus
        className="absolute right-6 top-6 rounded-md p-1 text-white transition hover:text-amber-400"
      >
        <CloseIcon className="h-7 w-7" />
      </button>
    </div>
  );
}
