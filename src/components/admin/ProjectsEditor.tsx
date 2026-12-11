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
import type { Project } from '@/lib/content/schema';
import { newId } from '@/lib/id';
import { UPLOAD_RULES, formatBytes } from '@/lib/uploads';

const emptyProject = (): Project => ({
  id: newId(),
  title: '',
  description: '',
  technologies: [''],
  features: [''],
  link: '',
  document: { url: '', fileName: '' },
  visible: true,
});

export default function ProjectsEditor({ content, update, upload, uploadsEnabled }: EditorProps) {
  const projects = content.projects;
  const setProjects = (next: Project[]) => update((c) => ({ ...c, projects: next }));
  const patch = (id: string, changes: Partial<Project>) =>
    update((c) => ({ ...c, projects: patchItem(c.projects, id, changes) }));

  async function handleDocument(id: string, file: File) {
    const uploaded = await upload('project', file);
    if (uploaded) patch(id, { document: uploaded });
  }

  return (
    <div className="space-y-6">
      <SectionTitle>Projects</SectionTitle>
      <Panel>
        <Toggle
          label="Show projects section"
          checked={content.settings.showProjects}
          onChange={(checked) =>
            update((c) => ({ ...c, settings: { ...c.settings, showProjects: checked } }))
          }
        />
      </Panel>

      <ul className="space-y-6">
        {projects.map((project, index) => (
          <ItemCard
            key={project.id}
            title={project.title || `project ${index + 1}`}
            visible={project.visible}
            onVisibleChange={(visible) => patch(project.id, { visible })}
            {...itemActions(projects, index, setProjects)}
          >
            <TextField
              label="Project title"
              value={project.title}
              maxLength={200}
              onChange={(title) => patch(project.id, { title })}
            />
            <TextField
              label="Description"
              value={project.description}
              rows={3}
              maxLength={2000}
              onChange={(description) => patch(project.id, { description })}
            />
            <ListField
              label="Technologies"
              itemLabel="Technology"
              values={project.technologies}
              maxLength={60}
              onChange={(technologies) => patch(project.id, { technologies })}
            />
            <LinesField
              label="Features"
              values={project.features}
              onChange={(features) => patch(project.id, { features })}
            />
            <TextField
              label="Project link"
              type="url"
              value={project.link}
              placeholder="https://github.com/you/project"
              hint="Only http(s) links are kept."
              onChange={(link) => patch(project.id, { link })}
            />
            <div className="space-y-3">
              {project.document.url && (
                <div className="flex flex-wrap items-center gap-4">
                  <a
                    href={project.document.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-amber-400 hover:underline"
                  >
                    {project.document.fileName || 'Current file'}
                  </a>
                  <button
                    type="button"
                    onClick={() => patch(project.id, { document: { url: '', fileName: '' } })}
                    className={dangerButton}
                  >
                    Remove file
                  </button>
                </div>
              )}
              <FileField
                label={`Project details (PDF, up to ${formatBytes(UPLOAD_RULES.project.maxBytes)})`}
                accept={UPLOAD_RULES.project.accept}
                disabled={!uploadsEnabled}
                hint={uploadsEnabled ? undefined : 'Uploads need Supabase to be configured.'}
                onFile={(file) => handleDocument(project.id, file)}
              />
            </div>
          </ItemCard>
        ))}
      </ul>

      <AddButton onClick={() => setProjects([...projects, emptyProject()])}>+ Add project</AddButton>
    </div>
  );
}
