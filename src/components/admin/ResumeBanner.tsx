'use client';

import { useId } from 'react';
import type { ResumeFillState } from '@/components/admin/useResumeFill';
import { UploadIcon } from '@/components/ui/icons';
import { UPLOAD_RULES } from '@/lib/uploads';

const shape =
  'inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold outline-pure transition';
const button = `${shape} bg-pure text-amber-300 hover:bg-pure/90`;
const outlineButton = `${shape} border border-pure/60 text-pure hover:bg-pure/15`;

type Props = {
  fill: ResumeFillState;
  hasResume: boolean;
  /** Opens the Resume tab, where the progress and the review are shown. */
  onOpen: () => void;
};

/** At the top of an unfinished dashboard: the quickest way to fill it in. */
export default function ResumeBanner({ fill, hasResume, onOpen }: Props) {
  const id = useId();
  const { reading, reviewing } = fill;

  function start(file?: File) {
    fill.read(file);
    onOpen();
  }

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="gloss mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl px-5 py-3.5 text-pure"
    >
      <div className="min-w-0">
        <h2 id={`${id}-title`} className="font-semibold">
          {reviewing ? 'Your resume is ready' : 'Fill your portfolio from your resume'}
        </h2>
        <p className="text-sm text-pure/90">
          {reviewing
            ? 'Choose which details to add.'
            : `AI reads your resume and fills in your details.${hasResume ? '' : ' Visitors can open the PDF too.'}`}
        </p>
      </div>
      {reading || reviewing ? (
        <button type="button" onClick={onOpen} className={button}>
          {reading ? 'Reading your resume…' : 'Choose what to add'}
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {hasResume && (
            <button type="button" onClick={() => start()} className={button}>
              Fill from resume
            </button>
          )}
          <div>
            <input
              id={id}
              type="file"
              accept={UPLOAD_RULES.resume.accept}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) start(file);
              }}
              className="peer sr-only"
            />
            <label
              htmlFor={id}
              className={`${hasResume ? outlineButton : button} peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2`}
            >
              <UploadIcon className="h-4 w-4" />
              {hasResume ? 'Upload new' : 'Upload my resume'}
            </label>
          </div>
        </div>
      )}
    </section>
  );
}
