'use client';

import { useEffect, useState } from 'react';

type Props = {
  title: string;
  url: string;
  fileName: string;
  onClose: () => void;
};

// Shows a PDF on top of the page instead of opening a new tab.
export default function PdfViewer({ title, url, fileName, onClose }: Props) {
  const [canShowPdf, setCanShowPdf] = useState(true);
  const downloadUrl = url + '?download=' + encodeURIComponent(fileName || 'document.pdf');

  useEffect(() => {
    // Some browsers, mostly on Android, cannot display a PDF inside a page.
    setCanShowPdf((navigator as any).pdfViewerEnabled !== false);

    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <div className={'fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-3 md:p-8'} onClick={onClose}>
      <div role={'dialog'} aria-modal={'true'} aria-label={title} className={'flex flex-col w-full max-w-4xl h-full rounded-xl overflow-hidden border border-white/10 bg-[#12090C]'} onClick={(e) => e.stopPropagation()}>
        <div className={'flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10'}>
          <h2 className={'font-semibold text-slate-100 truncate'}>{title}</h2>
          <div className={'flex items-center gap-3'}>
            <a href={downloadUrl} className={'px-4 py-1.5 rounded-full btn-gradient text-sm font-medium text-white hover:brightness-110 transition'}>Download</a>
            <button type={'button'} onClick={onClose} aria-label={'Close'} className={'text-2xl leading-none text-slate-300 hover:text-white'}>×</button>
          </div>
        </div>
        {canShowPdf ? (
          <iframe src={url + '#navpanes=0&view=FitH'} title={title} className={'flex-1 w-full bg-white'} />
        ) : (
          <p className={'p-6 text-slate-300'}>This browser can&apos;t preview PDFs here. Use the Download button to open the file.</p>
        )}
      </div>
    </div>
  );
}
