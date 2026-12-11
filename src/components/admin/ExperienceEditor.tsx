'use client';

import {
  AddButton,
  ItemCard,
  LinesField,
  ListField,
  Panel,
  SectionTitle,
  TextField,
  Toggle,
} from '@/components/admin/fields';
import { itemActions, patchItem, type EditorProps } from '@/components/admin/types';
import type { ExperienceItem } from '@/lib/content/schema';
import { newId } from '@/lib/id';

const emptyJob = (): ExperienceItem => ({
  id: newId(),
  company: '',
  position: '',
  project: '',
  period: '',
  description: [],
  technologies: [],
  visible: true,
});

export default function ExperienceEditor({ content, update }: EditorProps) {
  const jobs = content.experience;
  const setJobs = (next: ExperienceItem[]) => update((c) => ({ ...c, experience: next }));
  const patch = (id: string, changes: Partial<ExperienceItem>) =>
    update((c) => ({ ...c, experience: patchItem(c.experience, id, changes) }));

  return (
    <div className="space-y-6">
      <SectionTitle>Experience</SectionTitle>
      <Panel>
        <Toggle
          label="Show experience section"
          checked={content.settings.showExperience}
          onChange={(checked) =>
            update((c) => ({ ...c, settings: { ...c.settings, showExperience: checked } }))
          }
        />
      </Panel>

      <ul className="space-y-6">
        {jobs.map((job, index) => (
          <ItemCard
            key={job.id}
            title={job.company || `experience ${index + 1}`}
            visible={job.visible}
            onVisibleChange={(visible) => patch(job.id, { visible })}
            {...itemActions(jobs, index, setJobs)}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Company"
                value={job.company}
                maxLength={150}
                onChange={(company) => patch(job.id, { company })}
              />
              <TextField
                label="Position"
                value={job.position}
                maxLength={150}
                onChange={(position) => patch(job.id, { position })}
              />
              <TextField
                label="Project / role"
                value={job.project}
                maxLength={200}
                onChange={(project) => patch(job.id, { project })}
              />
              <TextField
                label="Period"
                value={job.period}
                maxLength={60}
                placeholder="2023 — Present"
                onChange={(period) => patch(job.id, { period })}
              />
            </div>
            <LinesField
              label="Description"
              values={job.description}
              rows={6}
              onChange={(description) => patch(job.id, { description })}
            />
            <ListField
              label="Technologies"
              itemLabel="Technology"
              values={job.technologies}
              maxLength={60}
              onChange={(technologies) => patch(job.id, { technologies })}
            />
          </ItemCard>
        ))}
      </ul>

      <AddButton onClick={() => setJobs([...jobs, emptyJob()])}>+ Add experience</AddButton>
    </div>
  );
}
