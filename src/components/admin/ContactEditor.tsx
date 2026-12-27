'use client';

import { Panel, SectionTitle, TextField, Toggle } from '@/components/admin/fields';
import type { EditorProps } from '@/components/admin/types';
import type { ContactSettings, PortfolioContent } from '@/lib/content/schema';

type Contact = PortfolioContent['contact'];

const FIELDS: {
  key: keyof Contact;
  setting: keyof ContactSettings;
  label: string;
  type: 'text' | 'email' | 'url';
  maxLength: number;
  placeholder?: string;
  hint?: string;
}[] = [
  {
    key: 'email',
    setting: 'showEmail',
    label: 'Email',
    type: 'email',
    maxLength: 254,
    hint: 'Only shown on your page. It does not change where messages go.',
  },
  { key: 'location', setting: 'showLocation', label: 'Location', type: 'text', maxLength: 150 },
  {
    key: 'github',
    setting: 'showGithub',
    label: 'GitHub URL',
    type: 'url',
    maxLength: 2048,
    placeholder: 'https://github.com/you',
  },
  {
    key: 'linkedin',
    setting: 'showLinkedin',
    label: 'LinkedIn URL',
    type: 'url',
    maxLength: 2048,
    placeholder: 'https://www.linkedin.com/in/you',
  },
];

type Props = EditorProps & {
  /** The address the owner logs in with, which is where contact-form messages go. */
  loginEmail: string;
};

export default function ContactEditor({ content, update, loginEmail }: Props) {
  const { contact, settings } = content;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <SectionTitle>Contact</SectionTitle>
        <Toggle
          label="Show contact section"
          checked={settings.showContact}
          onChange={(checked) => update((c) => ({ ...c, settings: { ...c.settings, showContact: checked } }))}
        />
      </div>
      <p className="break-words text-slate-300">
        Messages from your contact form go to{' '}
        <span className="font-semibold text-slate-100">{loginEmail}</span>, your login email.
      </p>
      <Panel>
        <div className="space-y-6">
          {FIELDS.map(({ key, setting, label, ...field }) => (
            <TextField
              key={key}
              label={label}
              value={contact[key]}
              onChange={(value) => update((c) => ({ ...c, contact: { ...c.contact, [key]: value } }))}
              aside={
                <Toggle
                  compact
                  label={`Show ${label.replace(' URL', '')}`}
                  checked={settings.contact[setting]}
                  onChange={(checked) =>
                    update((c) => ({
                      ...c,
                      settings: { ...c.settings, contact: { ...c.settings.contact, [setting]: checked } },
                    }))
                  }
                />
              }
              {...field}
            />
          ))}
        </div>
      </Panel>
    </div>
  );
}
