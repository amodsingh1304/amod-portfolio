'use client';

import { useId } from 'react';
import { ItemCard, Panel, SectionTitle, TextField, inputClass, linkButton } from '@/components/admin/fields';
import { itemActions, patchItem, removeItem, type EditorProps } from '@/components/admin/types';
import { CATEGORIES, applyCategory } from '@/lib/content/categories';
import { CATEGORY_IDS, SECTION_KIND_IDS, type Category, type Section } from '@/lib/content/schema';
import {
  MAX_SECTIONS,
  SECTION_KINDS,
  addSection,
  isInUse,
  reorderInUse,
  sectionTitle,
  sectionsInUse,
} from '@/lib/content/sections';

/** Which sections the portfolio has, their headings and their order. */
export default function SectionsManager({ content, update }: EditorProps) {
  const categoryId = useId();
  const sections = sectionsInUse(content);
  const setAside = content.sections.filter(
    (section) => !isInUse(section, content.category) && section.items.length > 0,
  );
  const full = sections.length >= MAX_SECTIONS;
  const setSections = (next: Section[]) => update((c) => ({ ...c, sections: reorderInUse(c, next) }));

  function remove(section: Section) {
    const count = section.items.length;
    if (
      count > 0 &&
      !window.confirm(
        `Remove "${sectionTitle(section)}" and the ${count === 1 ? 'entry' : `${count} entries`} in it? To keep them, hide the section instead.`,
      )
    ) {
      return;
    }
    update((c) => ({ ...c, sections: removeItem(c.sections, section.id) }));
  }

  return (
    <div className="space-y-6">
      <SectionTitle>Sections</SectionTitle>
      <p className="text-slate-400">
        Choose what your portfolio shows and in what order. About comes first and Contact comes last.
      </p>

      <Panel>
        <label htmlFor={categoryId} className="mb-2 block text-sm font-medium text-slate-300">
          Category
        </label>
        <select
          id={categoryId}
          value={content.category}
          onChange={(event) => update((c) => applyCategory(c, event.target.value as Category))}
          aria-describedby={`${categoryId}-hint`}
          className={inputClass}
        >
          {CATEGORY_IDS.map((id) => (
            <option key={id} value={id}>
              {CATEGORIES[id].label}
            </option>
          ))}
        </select>
        <p id={`${categoryId}-hint`} className="mt-1 text-xs text-slate-400">
          Shows the sections for this category. What you wrote in the others is kept, and comes back when you
          switch back.
        </p>
      </Panel>

      <ul className="space-y-4">
        {sections.map((section, index) => (
          <ItemCard
            key={section.id}
            title={sectionTitle(section)}
            visible={section.visible}
            onVisibleChange={(visible) =>
              update((c) => ({ ...c, sections: patchItem(c.sections, section.id, { visible }) }))
            }
            {...itemActions(sections, index, setSections)}
            onRemove={() => remove(section)}
          >
            <TextField
              label="Heading"
              value={section.title}
              maxLength={60}
              placeholder={SECTION_KINDS[section.kind].label}
              hint={`${SECTION_KINDS[section.kind].description}. ${
                section.items.length === 0
                  ? 'Empty, so visitors do not see it yet.'
                  : `${section.items.length} ${section.items.length === 1 ? 'entry' : 'entries'}.`
              }`}
              onChange={(title) =>
                update((c) => ({ ...c, sections: patchItem(c.sections, section.id, { title }) }))
              }
            />
          </ItemCard>
        ))}
      </ul>

      {setAside.length > 0 && (
        <Panel title="Kept from your other categories">
          <p className="mb-4 text-sm text-slate-400">
            These are saved but not shown. Use one here too, or switch category to get them all back.
          </p>
          <ul className="space-y-3">
            {setAside.map((section) => (
              <li key={section.id} className="flex flex-wrap items-center justify-between gap-3">
                <span className="min-w-0 break-words text-slate-200">
                  {sectionTitle(section)}{' '}
                  <span className="text-sm text-slate-400">
                    ({section.categories.map((id) => CATEGORIES[id].label).join(', ')})
                  </span>
                </span>
                <button
                  type="button"
                  disabled={full}
                  onClick={() =>
                    update((c) => ({
                      ...c,
                      sections: patchItem(c.sections, section.id, {
                        categories: [...section.categories, c.category],
                      }),
                    }))
                  }
                  aria-label={`Use ${sectionTitle(section)} here too`}
                  className={linkButton}
                >
                  Use here too
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title="Add a section">
        {full ? (
          <p className="text-slate-400">You have {MAX_SECTIONS} sections, which is the most allowed.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {SECTION_KIND_IDS.map((kind) => (
              <li key={kind}>
                <button
                  type="button"
                  onClick={() => update((c) => ({ ...c, sections: addSection(c.sections, kind) }))}
                  className="h-full w-full rounded-xl border border-slate-700 p-4 text-left transition hover:border-amber-500/60 hover:bg-white/5"
                >
                  <span className="block font-medium text-amber-300">+ {SECTION_KINDS[kind].label}</span>
                  <span className="mt-1 block text-sm text-slate-400">{SECTION_KINDS[kind].description}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
