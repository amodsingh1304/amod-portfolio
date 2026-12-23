'use client';

import {
  AddButton,
  FileField,
  ItemCard,
  LinesField,
  ListField,
  Panel,
  SectionTitle,
  TextField,
  Toggle,
  dangerButton,
} from '@/components/admin/fields';
import { itemActions, patchItem, type EditorProps } from '@/components/admin/types';
import type { Section, SectionItem } from '@/lib/content/schema';
import { MAX_ITEMS, SECTION_KINDS, emptyItem, sectionTitle, type FieldSpec } from '@/lib/content/sections';
import { UPLOAD_RULES, formatBytes } from '@/lib/uploads';

const MAX_LENGTH = { title: 200, subtitle: 200, detail: 200, period: 60, text: 5000, link: 2048 } as const;

/** Edits any section; the fields come from its kind. */
export default function SectionEditor({
  section,
  update,
  upload,
  uploadsEnabled,
}: EditorProps & { section: Section }) {
  const { itemLabel, fields } = SECTION_KINDS[section.kind];

  const change = (recipe: (section: Section) => Section) =>
    update((c) => ({ ...c, sections: c.sections.map((s) => (s.id === section.id ? recipe(s) : s)) }));
  const patch = (changes: Partial<Section>) => change((s) => ({ ...s, ...changes }));
  const patchEntry = (id: string, changes: Partial<SectionItem>) =>
    change((s) => ({ ...s, items: patchItem(s.items, id, changes) }));

  async function uploadDocument(id: string, file: File) {
    const uploaded = await upload('project', file);
    if (uploaded) patchEntry(id, { document: uploaded });
  }

  function renderField(field: FieldSpec, item: SectionItem) {
    switch (field.key) {
      case 'points':
        return (
          <LinesField
            key={field.key}
            label={field.label}
            values={item.points}
            onChange={(points) => patchEntry(item.id, { points })}
          />
        );
      case 'tags':
        return (
          <ListField
            key={field.key}
            label={field.label}
            itemLabel={field.itemLabel ?? 'Entry'}
            values={item.tags}
            onChange={(tags) => patchEntry(item.id, { tags })}
          />
        );
      case 'document':
        return (
          <div key={field.key} className="space-y-3">
            {item.document.url && (
              <div className="flex flex-wrap items-center gap-4">
                <a
                  href={item.document.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-amber-400 hover:underline"
                >
                  {item.document.fileName || 'Current file'}
                </a>
                <button
                  type="button"
                  onClick={() => patchEntry(item.id, { document: { url: '', fileName: '' } })}
                  className={dangerButton}
                >
                  Remove file
                </button>
              </div>
            )}
            <FileField
              label={`${field.label} (PDF, up to ${formatBytes(UPLOAD_RULES.project.maxBytes)})`}
              action="Upload PDF"
              accept={UPLOAD_RULES.project.accept}
              disabled={!uploadsEnabled}
              hint={uploadsEnabled ? undefined : 'Uploads need Supabase to be configured.'}
              onFile={(file) => uploadDocument(item.id, file)}
            />
          </div>
        );
      default: {
        const { key, label, rows, placeholder, hint } = field;
        return (
          <TextField
            key={key}
            label={label}
            type={key === 'link' ? 'url' : 'text'}
            value={item[key]}
            rows={rows}
            maxLength={MAX_LENGTH[key]}
            placeholder={placeholder}
            hint={hint ?? (key === 'link' ? 'Only http(s) links are kept.' : undefined)}
            onChange={(value) => patchEntry(item.id, { [key]: value })}
          />
        );
      }
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <SectionTitle>{sectionTitle(section)}</SectionTitle>
        <Toggle
          label="Show this section"
          checked={section.visible}
          onChange={(visible) => patch({ visible })}
        />
      </div>
      <Panel>
        <div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Section heading"
              value={section.title}
              maxLength={60}
              placeholder={SECTION_KINDS[section.kind].label}
              onChange={(title) => patch({ title })}
            />
            <TextField
              label="Short introduction"
              value={section.intro}
              maxLength={300}
              placeholder="Optional"
              onChange={(intro) => patch({ intro })}
            />
          </div>
        </div>
      </Panel>

      {section.items.length === 0 && (
        <p className="text-slate-400">
          Nothing here yet. Visitors won&apos;t see this section until you add something.
        </p>
      )}
      <ul className="space-y-6">
        {section.items.map((item, index) => (
          <ItemCard
            key={item.id}
            title={item.title || `${itemLabel} ${index + 1}`}
            visible={item.visible}
            onVisibleChange={(visible) => patchEntry(item.id, { visible })}
            {...itemActions(section.items, index, (items) => patch({ items }))}
          >
            {fields.map((field) => renderField(field, item))}
          </ItemCard>
        ))}
      </ul>

      {section.items.length < MAX_ITEMS && (
        <AddButton onClick={() => change((s) => ({ ...s, items: [...s.items, emptyItem()] }))}>
          + Add {itemLabel}
        </AddButton>
      )}
    </div>
  );
}
