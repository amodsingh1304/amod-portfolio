import { describe, expect, it } from 'vitest';
import { CATEGORIES, applyCategory } from '@/lib/content/categories';
import { referencedFiles, starterContent } from '@/lib/content/defaults';
import { CATEGORY_IDS, SECTION_KIND_IDS, parseContent } from '@/lib/content/schema';
import { SECTION_KINDS, addSection, emptyItem, sectionsInUse, visibleSections } from '@/lib/content/sections';
import { oldPortfolio } from '../fixtures/oldPortfolio';

function parse(input: unknown) {
  const result = parseContent(input);
  if (!result.success) throw new Error(result.error.message);
  return result.data;
}

describe('converting older portfolios', () => {
  const content = parse(oldPortfolio);
  const items = (kind: string) => content.sections.find((section) => section.kind === kind)!.items;

  it('keeps every entry and its text', () => {
    expect(content.category).toBe('engineer');
    expect(content.sections.map((section) => section.id)).toEqual(['skills', 'experience', 'projects']);
    expect(items('skills').map((item) => [item.title, item.tags])).toEqual(
      oldPortfolio.skills.categories.map((group) => [group.title, group.skills]),
    );
    expect(
      items('experience').map((item) => [item.subtitle, item.title, item.detail, item.period, item.points]),
    ).toEqual(
      oldPortfolio.experience.map((job) => [
        job.company,
        job.position,
        job.project,
        job.period,
        job.description,
      ]),
    );
    expect(items('projects').map((item) => [item.title, item.text, item.points, item.tags])).toEqual(
      oldPortfolio.projects.map((p) => [p.title, p.description, p.features, p.technologies]),
    );
    expect(content.about.statistics.map((stat) => stat.value)).toEqual(['3 Years', '4+', '15+', '100%']);
  });

  it('changes nothing when converted content is saved and loaded again', () => {
    expect(parse(JSON.parse(JSON.stringify(content)))).toEqual(content);
  });

  it('keeps hidden sections hidden, and project files referenced', () => {
    const old = parse({
      projects: [{ title: 'P', document: { url: 'https://files.example.com/p.pdf', fileName: 'p.pdf' } }],
      settings: { showProjects: false },
    });
    expect(old.sections.find((section) => section.kind === 'projects')?.visible).toBe(false);
    expect(referencedFiles(old)).toEqual(['https://files.example.com/p.pdf']);
  });

  it('does not bring back sections the owner removed', () => {
    expect(parse({ sections: [] }).sections).toEqual([]);
  });
});

describe('sections', () => {
  it('gives every section a unique anchor that does not clash with the page', () => {
    const { sections } = parse({
      sections: [
        { id: 'contact', kind: 'details' },
        { id: 'skills', kind: 'skills' },
        { id: 'skills', kind: 'skills' },
        { id: 'has spaces "', kind: 'text' },
      ],
    });
    const ids = sections.map((section) => section.id);
    expect(new Set(ids).size).toBe(4);
    expect(ids).not.toContain('contact');
    expect(ids.every((id) => /^[a-z0-9-]+$/i.test(id))).toBe(true);
  });

  it('rejects unknown kinds and too many sections', () => {
    expect(parseContent({ sections: [{ kind: 'script' }] }).success).toBe(false);
    const many = Array.from({ length: 41 }, () => ({ kind: 'text' }));
    expect(parseContent({ sections: many }).success).toBe(false);
  });

  it('shows only sections with something in them', () => {
    let { sections } = starterContent('Priya', 'freelancer');
    expect(visibleSections({ sections, category: 'freelancer' })).toEqual([]);
    sections = [{ ...sections[0], items: [emptyItem(), { ...emptyItem(), title: 'Editing' }] }];
    expect(visibleSections({ sections, category: 'freelancer' })[0].items).toHaveLength(1);
  });

  it('numbers a second section of the same kind', () => {
    const sections = SECTION_KIND_IDS.reduce((all, kind) => addSection(all, kind), addSection([], 'text'));
    expect(sections.at(-1)).toMatchObject({ id: 'text-2', title: SECTION_KINDS.text.label });
  });
});

describe('categories', () => {
  it.each(CATEGORY_IDS)('%s starts with valid sections', (category) => {
    const content = starterContent('Priya', category);
    expect(parse(content)).toEqual(content);
    expect(content.sections).toHaveLength(CATEGORIES[category].sections.length);
  });

  const titles = (content: ReturnType<typeof parse>) => sectionsInUse(content).map((s) => s.title);
  const fill = (content: ReturnType<typeof parse>) => ({
    ...content,
    sections: content.sections.map((s) => ({
      ...s,
      items: [{ ...emptyItem(), title: `My ${s.title}`, tags: ['x'] }],
    })),
  });

  it('shows only the chosen category, and brings filled sections back', () => {
    const doctor = fill(starterContent('Priya', 'doctor'));
    const student = applyCategory(doctor, 'student');
    expect(titles(student)).toEqual(['Education', 'Projects', 'Skills', 'Certificates']);
    expect(visibleSections(student)).toEqual([]);

    // Saving in between loses nothing.
    const back = applyCategory(parse(JSON.parse(JSON.stringify(student))), 'doctor');
    expect(sectionsInUse(back)).toEqual(doctor.sections);
    expect(visibleSections(back)).toHaveLength(4);
    expect(back.about.statistics.map((s) => s.label)).toEqual(['Experience', 'Patients treated']);
  });

  it('shares sections that categories have in common, and keeps renamed and added ones', () => {
    let content = fill(starterContent('Priya', 'doctor'));
    content = {
      ...content,
      sections: addSection(
        content.sections.map((s) => (s.kind === 'skills' ? { ...s, title: 'What I treat' } : s)),
        'text',
      ),
    };
    const teacher = applyCategory(content, 'teacher');
    expect(titles(teacher)).toEqual(['Subjects', 'Qualifications', 'Experience', 'Achievements', 'Text']);
    expect(titles(applyCategory(teacher, 'doctor'))).toContain('What I treat');
    expect(titles(applyCategory(teacher, 'doctor'))).toHaveLength(5);
  });

  it('recognises sections saved before categories were recorded', () => {
    const doctor = fill(starterContent('Priya', 'doctor'));
    const old = {
      ...doctor,
      category: 'student',
      sections: doctor.sections.map((section) => ({ ...section, categories: undefined })),
    };
    expect(titles(parse(old))).toEqual([]);
  });

  it('can visit every category within the limits', () => {
    const all = CATEGORY_IDS.reduce((c, id) => fill(applyCategory(c, id)), parse(oldPortfolio));
    expect(parse(all)).toEqual(all);
  });
});
