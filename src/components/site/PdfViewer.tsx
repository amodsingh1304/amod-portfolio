'use client';

import { useState } from 'react';
import { useModal } from '@/components/ui/useModal';
import { CloseIcon } from '@/components/ui/icons';
import { downloadUrl } from '@/lib/url';

type Props = {
  title: string;
  url: string;
  fileName: string;
  onClose: () => void;
};

/** Shows a PDF on top of the page instead of opening a new tab. */
export default function PdfViewer({ title, url, fileName, onClose }: Props) {
  const dialogRef = useModal<HTMLDivElement>(onClose);
  // Some browsers, mostly on Android, cannot display a PDF inside a page.
  const [canShowPdf] = useState(() => navigator.pdfViewerEnabled !== false);
  const titleId = 'pdf-viewer-title';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-3 md:p-8"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex h-full w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-white/10 bg-canvas"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <h2 id={titleId} className="truncate font-semibold text-slate-100">
            {title}
          </h2>
          <div className="flex items-center gap-3">
            <a
              href={downloadUrl(url, fileName)}
              className="btn-gradient rounded-full px-4 py-1.5 text-sm font-medium text-white transition hover:brightness-110"
            >
              Download
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              data-autofocus
              className="rounded-md p-1 text-slate-300 hover:text-white"
            >
              <CloseIcon className="h-6 w-6" />
            </button>
          </div>
        </div>
        {canShowPdf ? (
          <iframe src={`${url}#navpanes=0&view=FitH`} title={title} className="w-full flex-1 bg-white" />
        ) : (
          <p className="p-6 text-slate-300">
            This browser can&apos;t preview PDFs here. Use the Download button to open the file.
          </p>
        )}
      </div>
    </div>
  );
}
