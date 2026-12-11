'use client';

import { FileField, Panel, SectionTitle, TextField, Toggle, dangerButton } from '@/components/admin/fields';
import type { EditorProps } from '@/components/admin/types';
import type { HeroSettings, PortfolioContent } from '@/lib/content/schema';
import { UPLOAD_RULES, formatBytes } from '@/lib/uploads';

type Hero = PortfolioContent['hero'];
type Statistics = PortfolioContent['about']['statistics'];

const STAT_FIELDS: { key: keyof Statistics; label: string }[] = [
  { key: 'years', label: 'Years experience' },
  { key: 'projects', label: 'Projects completed' },
  { key: 'technologies', label: 'Technologies' },
  { key: 'satisfaction', label: 'Client satisfaction' },
];

export default function AboutEditor({ content, update, upload, uploadsEnabled }: EditorProps) {
  const { hero, about, settings } = content;

  const setHero = (patch: Partial<Hero>) => update((c) => ({ ...c, hero: { ...c.hero, ...patch } }));
  const setShown = (key: keyof HeroSettings) => (checked: boolean) =>
    update((c) => ({ ...c, settings: { ...c.settings, hero: { ...c.settings.hero, [key]: checked } } }));
  const setStat = (key: keyof Statistics) => (value: string) =>
    update((c) => ({
      ...c,
      about: { ...c.about, statistics: { ...c.about.statistics, [key]: value } },
    }));

  async function handlePhoto(file: File) {
    const uploaded = await upload('image', file);
    if (uploaded) setHero({ logo: uploaded.url });
  }

  return (
    <div className="space-y-6">
      <SectionTitle>About</SectionTitle>
      <div className="flex flex-wrap gap-6">
        <Toggle
          label="Show section"
          checked={settings.showHero}
          onChange={(checked) => update((c) => ({ ...c, settings: { ...c.settings, showHero: checked } }))}
        />
        <Toggle label="Show buttons" checked={settings.hero.showButtons} onChange={setShown('showButtons')} />
      </div>

      <Panel title="Profile photo">
        <div className="space-y-4">
          <Toggle
            label="Show profile photo"
            checked={settings.hero.showLogo}
            onChange={setShown('showLogo')}
          />
          {hero.logo && (
            <div className="flex items-center gap-4">
              <img
                src={hero.logo}
                alt="Current profile photo"
                className="h-16 w-16 rounded-full object-cover"
              />
              <button type="button" onClick={() => setHero({ logo: '' })} className={dangerButton}>
                Remove photo
              </button>
            </div>
          )}
          <FileField
            label={hero.logo ? 'Replace photo' : 'Upload photo'}
            accept={UPLOAD_RULES.image.accept}
            onFile={handlePhoto}
            disabled={!uploadsEnabled}
            hint={
              uploadsEnabled
                ? `PNG, JPEG or WebP, up to ${formatBytes(UPLOAD_RULES.image.maxBytes)}.`
                : 'Uploads need Supabase to be configured.'
            }
          />
        </div>
      </Panel>

      <Panel>
        <div className="space-y-4">
          <Toggle label="Show name" checked={settings.hero.showName} onChange={setShown('showName')} />
          <TextField label="Name" value={hero.name} maxLength={100} onChange={(name) => setHero({ name })} />
        </div>
      </Panel>

      <Panel>
        <div className="space-y-4">
          <Toggle label="Show title" checked={settings.hero.showTitle} onChange={setShown('showTitle')} />
          <TextField
            label="Title"
            value={hero.title}
            maxLength={200}
            onChange={(title) => setHero({ title })}
          />
        </div>
      </Panel>

      <Panel>
        <div className="space-y-4">
          <Toggle
            label="Show headline"
            checked={settings.hero.showHeadline}
            onChange={setShown('showHeadline')}
          />
          <TextField
            label="Headline"
            value={hero.headline}
            maxLength={300}
            onChange={(headline) => setHero({ headline })}
          />
        </div>
      </Panel>

      <Panel>
        <div className="space-y-4">
          <Toggle
            label="Show content"
            checked={settings.hero.showContent}
            onChange={setShown('showContent')}
          />
          <TextField
            label="Content"
            value={about.content}
            rows={8}
            maxLength={20000}
            hint="Leave a blank line between paragraphs."
            onChange={(text) => update((c) => ({ ...c, about: { ...c.about, content: text } }))}
          />
        </div>
      </Panel>

      <Panel title="Statistics">
        <div className="space-y-4">
          <Toggle
            label="Show statistics"
            checked={settings.hero.showStatistics}
            onChange={setShown('showStatistics')}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            {STAT_FIELDS.map(({ key, label }) => (
              <TextField
                key={key}
                label={label}
                value={about.statistics[key]}
                maxLength={20}
                onChange={setStat(key)}
              />
            ))}
          </div>
          <p className="text-xs text-slate-400">Empty statistics are not shown.</p>
        </div>
      </Panel>
    </div>
  );
}
