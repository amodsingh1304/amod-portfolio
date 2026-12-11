'use client';

import {
  AddButton,
  ItemCard,
  ListField,
  Panel,
  SectionTitle,
  TextField,
  Toggle,
} from '@/components/admin/fields';
import { itemActions, patchItem, type EditorProps } from '@/components/admin/types';
import type { SkillCategory } from '@/lib/content/schema';
import { newId } from '@/lib/id';

export default function SkillsEditor({ content, update }: EditorProps) {
  const categories = content.skills.categories;
  const setCategories = (next: SkillCategory[]) => update((c) => ({ ...c, skills: { categories: next } }));
  const patch = (id: string, changes: Partial<SkillCategory>) =>
    update((c) => ({ ...c, skills: { categories: patchItem(c.skills.categories, id, changes) } }));

  return (
    <div className="space-y-6">
      <SectionTitle>Skills</SectionTitle>
      <Panel>
        <Toggle
          label="Show skills section"
          checked={content.settings.showSkills}
          onChange={(checked) => update((c) => ({ ...c, settings: { ...c.settings, showSkills: checked } }))}
        />
      </Panel>

      <ul className="space-y-6">
        {categories.map((category, index) => (
          <ItemCard
            key={category.id}
            title={category.title || `category ${index + 1}`}
            visible={category.visible}
            onVisibleChange={(visible) => patch(category.id, { visible })}
            {...itemActions(categories, index, setCategories, { minItems: 1 })}
          >
            <TextField
              label="Category title"
              value={category.title}
              maxLength={100}
              onChange={(title) => patch(category.id, { title })}
            />
            <ListField
              label="Skills"
              itemLabel="Skill"
              values={category.skills}
              onChange={(skills) => patch(category.id, { skills })}
            />
          </ItemCard>
        ))}
      </ul>

      <AddButton
        onClick={() =>
          setCategories([...categories, { id: newId(), title: '', skills: [''], visible: true }])
        }
      >
        + Add category
      </AddButton>
    </div>
  );
}
