'use client';

import { FileField, Panel, SectionTitle, Toggle, dangerButton } from '@/components/admin/fields';
import ResumeFill from '@/components/admin/ResumeFill';
import type { EditorProps } from '@/components/admin/types';
import { UPLOAD_RULES, formatBytes } from '@/lib/uploads';

export default function ResumeEditor({ content, update, upload, uploadsEnabled, resumeFill }: EditorProps) {
  const { resume, settings } = content;

  async function handleFile(file: File) {
    const uploaded = await upload('resume', file);
    if (uploaded) update((c) => ({ ...c, resume: uploaded }));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <SectionTitle>Resume</SectionTitle>
        <Toggle
          label="Show resume buttons"
          checked={settings.showResume}
          onChange={(checked) => update((c) => ({ ...c, settings: { ...c.settings, showResume: checked } }))}
        />
      </div>
      <Panel>
        <div className="space-y-4">
          {resume.url ? (
            <div className="flex flex-wrap items-center gap-4">
              <a
                href={resume.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-amber-400 hover:underline"
              >
                {resume.fileName || 'Current resume'}
              </a>
              <button
                type="button"
                onClick={() => update((c) => ({ ...c, resume: { url: '', fileName: '' } }))}
                className={dangerButton}
              >
                Remove
              </button>
            </div>
          ) : (
            <p className="text-sm text-slate-400">
              No resume uploaded yet. The resume buttons stay hidden until you add one.
            </p>
          )}
          <FileField
            label={`Resume (PDF, up to ${formatBytes(UPLOAD_RULES.resume.maxBytes)})`}
            action={resume.url ? 'Replace PDF' : 'Upload PDF'}
            accept={UPLOAD_RULES.resume.accept}
            onFile={handleFile}
            disabled={!uploadsEnabled}
            hint={
              uploadsEnabled
                ? 'Anyone visiting your site can open this file. Click Save changes after uploading or removing it.'
                : 'Uploads need Supabase to be configured.'
            }
          />
        </div>
      </Panel>
      {resumeFill && <ResumeFill fill={resumeFill} hasResume={Boolean(resume.url)} />}
    </div>
  );
}
