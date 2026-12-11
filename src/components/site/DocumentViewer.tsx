'use client';

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import PdfViewer from '@/components/site/PdfViewer';

export type ViewableDocument = { title: string; url: string; fileName: string };

const OpenDocumentContext = createContext<((document: ViewableDocument) => void) | null>(null);

/** Hosts the single PDF viewer used by the resume and project-detail buttons. */
export function DocumentViewerProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<ViewableDocument | null>(null);
  const close = useCallback(() => setCurrent(null), []);

  return (
    <OpenDocumentContext value={setCurrent}>
      {children}
      {current && <PdfViewer {...current} onClose={close} />}
    </OpenDocumentContext>
  );
}

type OpenDocumentButtonProps = {
  document: ViewableDocument;
  className?: string;
  children: ReactNode;
};

export function OpenDocumentButton({ document, className, children }: OpenDocumentButtonProps) {
  const open = useContext(OpenDocumentContext);
  return (
    <button type="button" aria-haspopup="dialog" className={className} onClick={() => open?.(document)}>
      {children}
    </button>
  );
}
