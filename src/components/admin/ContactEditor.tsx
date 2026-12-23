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
    hint: 'Messages from your contact form are sent to this address.',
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

export default function ContactEditor({ content, update }: EditorProps) {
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
