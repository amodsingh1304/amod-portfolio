'use client';

import {
  FileField,
  Panel,
  SectionTitle,
  TextField,
  Toggle,
  dangerButton,
  linkButton,
} from '@/components/admin/fields';
import { MAX_ORIGINAL_BYTES } from '@/components/admin/shrinkImage';
import { patchItem, removeItem, type EditorProps } from '@/components/admin/types';
import type { HeroSettings, PortfolioContent, Statistic } from '@/lib/content/schema';
import { initialsOf } from '@/lib/content/view';
import { newId } from '@/lib/id';
import { UPLOAD_RULES, formatBytes } from '@/lib/uploads';

type Hero = PortfolioContent['hero'];

const MAX_STATISTICS = 4;

export default function AboutEditor({ content, update, upload, uploadsEnabled }: EditorProps) {
  const { hero, about, settings } = content;

  const setHero = (patch: Partial<Hero>) => update((c) => ({ ...c, hero: { ...c.hero, ...patch } }));
  const setShown = (key: keyof HeroSettings) => (checked: boolean) =>
    update((c) => ({ ...c, settings: { ...c.settings, hero: { ...c.settings.hero, [key]: checked } } }));
  const shownSwitch = (label: string, key: keyof HeroSettings) => (
    <Toggle compact label={label} checked={settings.hero[key]} onChange={setShown(key)} />
  );
  const setStatistics = (next: Statistic[]) =>
    update((c) => ({ ...c, about: { ...c.about, statistics: next } }));

  async function handlePhoto(file: File) {
    const uploaded = await upload('image', file);
    if (uploaded) setHero({ logo: uploaded.url });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <SectionTitle>About</SectionTitle>
        <div className="flex flex-wrap gap-6">
          <Toggle
            label="Show section"
            checked={settings.showHero}
            onChange={(checked) => update((c) => ({ ...c, settings: { ...c.settings, showHero: checked } }))}
          />
          <Toggle
            label="Show buttons"
            checked={settings.hero.showButtons}
            onChange={setShown('showButtons')}
          />
        </div>
      </div>

      <Panel title="Profile photo">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
          {hero.logo ? (
            <img
              src={hero.logo}
              alt="Current profile photo"
              className="h-28 w-28 shrink-0 rounded-full object-cover shadow-lg shadow-shade/40 ring-4 ring-amber-500/20"
            />
          ) : (
            <span
              aria-hidden="true"
              className="gloss flex h-28 w-28 shrink-0 items-center justify-center rounded-full text-4xl font-bold text-pure"
            >
              {initialsOf(hero.name)}
            </span>
          )}
          <div className="min-w-0 flex-1 basis-64 space-y-4">
            <FileField
              action={hero.logo ? 'Replace photo' : 'Upload photo'}
              extra={
                hero.logo && (
                  <button type="button" onClick={() => setHero({ logo: '' })} className={dangerButton}>
                    Remove photo
                  </button>
                )
              }
              accept={UPLOAD_RULES.image.accept}
              onFile={handlePhoto}
              disabled={!uploadsEnabled}
              hint={
                uploadsEnabled
                  ? `PNG, JPEG or WebP, up to ${formatBytes(MAX_ORIGINAL_BYTES)}. Made smaller for you, so your page opens fast.`
                  : 'Uploads need Supabase to be configured.'
              }
            />
            <Toggle
              label="Show profile photo"
              checked={settings.hero.showLogo}
              onChange={setShown('showLogo')}
            />
          </div>
        </div>
      </Panel>

      <Panel title="Your details">
        <div className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <TextField
              label="Name"
              value={hero.name}
              maxLength={100}
              onChange={(name) => setHero({ name })}
              aside={shownSwitch('Show name', 'showName')}
            />
            <TextField
              label="Title"
              value={hero.title}
              maxLength={200}
              placeholder="Your job, such as Dentist"
              onChange={(title) => setHero({ title })}
              aside={shownSwitch('Show title', 'showTitle')}
            />
          </div>
          <TextField
            label="Headline"
            value={hero.headline}
            maxLength={300}
            placeholder="One line about what you do best"
            onChange={(headline) => setHero({ headline })}
            aside={shownSwitch('Show headline', 'showHeadline')}
          />
          <TextField
            label="Content"
            value={about.content}
            rows={8}
            maxLength={20000}
            hint="Leave a blank line between paragraphs."
            onChange={(text) => update((c) => ({ ...c, about: { ...c.about, content: text } }))}
            aside={shownSwitch('Show content', 'showContent')}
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
          <ul className="space-y-4">
            {about.statistics.map((stat, index) => (
              <li key={stat.id} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
                <TextField
                  label={`Label ${index + 1}`}
                  value={stat.label}
                  maxLength={40}
                  placeholder="Experience"
                  onChange={(label) => setStatistics(patchItem(about.statistics, stat.id, { label }))}
                />
                <TextField
                  label={`Value ${index + 1}`}
                  value={stat.value}
                  maxLength={30}
                  placeholder="5 Years"
                  onChange={(value) => setStatistics(patchItem(about.statistics, stat.id, { value }))}
                />
                <button
                  type="button"
                  onClick={() => setStatistics(removeItem(about.statistics, stat.id))}
                  aria-label={`Remove statistic ${index + 1}`}
                  className={`${dangerButton} py-3 text-left`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          {about.statistics.length < MAX_STATISTICS && (
            <button
              type="button"
              onClick={() => setStatistics([...about.statistics, { id: newId(), label: '', value: '' }])}
              className={linkButton}
            >
              + Add statistic
            </button>
          )}
          <p className="text-xs text-slate-400">
            Up to {MAX_STATISTICS}. Ones without a value are not shown.
          </p>
        </div>
      </Panel>
    </div>
  );
}
