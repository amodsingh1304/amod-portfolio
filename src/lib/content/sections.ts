import type { Category, PortfolioContent, Section, SectionItem, SectionKind } from '@/lib/content/schema';
import { newId } from '@/lib/id';

/** Text fields an item can have. Which ones a section uses, and what they are called, is set below. */
type TextKey = 'title' | 'subtitle' | 'detail' | 'period' | 'text' | 'link';
type ListKey = 'points' | 'tags';

export type FieldSpec =
  | { key: TextKey; label: string; rows?: number; placeholder?: string; hint?: string }
  | { key: ListKey; label: string; itemLabel?: string }
  | { key: 'document'; label: string };

export type KindSpec = {
  /** Its name in "Add a section", and the heading a new one starts with. */
  label: string;
  description: string;
  itemLabel: string;
  fields: FieldSpec[];
};

/**
 * The kinds of section a portfolio can have. Everything shares one item shape, so the editor is
 * built from these lists; how each kind looks to visitors is in components/sections/SectionBlock.
 */
export const SECTION_KINDS: Record<SectionKind, KindSpec> = {
  skills: {
    label: 'Skills',
    description: 'Groups of short words: skills, subjects, specialities, tools',
    itemLabel: 'group',
    fields: [
      { key: 'title', label: 'Group title' },
      { key: 'tags', label: 'Entries', itemLabel: 'Entry' },
    ],
  },
  experience: {
    label: 'Experience',
    description: 'Jobs and roles, shown as a timeline',
    itemLabel: 'experience',
    fields: [
      { key: 'subtitle', label: 'Workplace', placeholder: 'Company, hospital or school' },
      { key: 'title', label: 'Position' },
      { key: 'detail', label: 'Project / department' },
      { key: 'period', label: 'Period', placeholder: '2023 — Present' },
      { key: 'points', label: 'Description' },
      { key: 'tags', label: 'Skills or tools used', itemLabel: 'Skill' },
    ],
  },
  education: {
    label: 'Education',
    description: 'Degrees, courses and qualifications, shown as a timeline',
    itemLabel: 'qualification',
    fields: [
      { key: 'title', label: 'Degree or course' },
      { key: 'subtitle', label: 'School, college or university' },
      { key: 'detail', label: 'Result', placeholder: '8.4 CGPA, First class' },
      { key: 'period', label: 'Period', placeholder: '2021 — 2025' },
      { key: 'points', label: 'Details' },
    ],
  },
  projects: {
    label: 'Projects',
    description: 'Work you have done, with links and PDFs',
    itemLabel: 'project',
    fields: [
      { key: 'title', label: 'Title' },
      { key: 'text', label: 'Description', rows: 3 },
      { key: 'tags', label: 'Skills or tools used', itemLabel: 'Skill' },
      { key: 'points', label: 'Highlights' },
      { key: 'link', label: 'Link', placeholder: 'https://example.com/project' },
      { key: 'document', label: 'Details' },
    ],
  },
  services: {
    label: 'Services',
    description: 'What you offer, with optional prices',
    itemLabel: 'service',
    fields: [
      { key: 'title', label: 'Service' },
      { key: 'detail', label: 'Price', placeholder: 'From ₹5,000', hint: 'Leave empty to hide it.' },
      { key: 'text', label: 'Description', rows: 3 },
      { key: 'points', label: 'What is included' },
    ],
  },
  testimonials: {
    label: 'Testimonials',
    description: 'Kind words from clients, patients or students',
    itemLabel: 'testimonial',
    fields: [
      { key: 'text', label: 'What they said', rows: 4 },
      { key: 'title', label: 'Name' },
      { key: 'subtitle', label: 'Who they are', placeholder: 'Owner, Sunrise Bakery' },
    ],
  },
  certificates: {
    label: 'Certificates',
    description: 'Certificates, awards and achievements',
    itemLabel: 'certificate',
    fields: [
      { key: 'title', label: 'Title' },
      { key: 'subtitle', label: 'Given by' },
      { key: 'period', label: 'Year' },
      { key: 'link', label: 'Link', placeholder: 'https://example.com/certificate' },
    ],
  },
  details: {
    label: 'Information',
    description: 'Labels and values: address, timings, fees',
    itemLabel: 'detail',
    fields: [
      { key: 'title', label: 'Label', placeholder: 'Monday to Friday' },
      { key: 'text', label: 'Value', rows: 2, placeholder: '10 am – 6 pm' },
    ],
  },
  text: {
    label: 'Text',
    description: 'Anything else, in your own words',
    itemLabel: 'text',
    fields: [
      { key: 'title', label: 'Small heading' },
      { key: 'text', label: 'Text', rows: 8, hint: 'Leave a blank line between paragraphs.' },
    ],
  },
};

export const MAX_SECTIONS = 15;
export const MAX_ITEMS = 50;

export function emptyItem(): SectionItem {
  return {
    id: newId(),
    title: '',
    subtitle: '',
    detail: '',
    period: '',
    text: '',
    points: [],
    tags: [],
    link: '',
    document: { url: '', fileName: '' },
    visible: true,
  };
}

/** Section ids are also the page's anchors, so they are readable: `services`, `services-2`. */
function freeSectionId(sections: Section[], kind: SectionKind): string {
  const used = new Set(sections.map((section) => section.id));
  let id: string = kind;
  for (let n = 2; used.has(id); n += 1) id = `${kind}-${n}`;
  return id;
}

/** Adds an empty section. Without `categories`, it stays whatever category is chosen. */
export function addSection(
  sections: Section[],
  kind: SectionKind,
  { title, categories = [] }: Partial<Pick<Section, 'title' | 'categories'>> = {},
): Section[] {
  return [
    ...sections,
    {
      id: freeSectionId(sections, kind),
      kind,
      title: title ?? SECTION_KINDS[kind].label,
      intro: '',
      categories,
      visible: true,
      items: [],
    },
  ];
}

/** Whether an item has anything to show. Skill groups need at least one entry. */
export function itemHasContent(kind: SectionKind, item: SectionItem): boolean {
  if (kind === 'skills') return item.tags.some(Boolean);
  return Boolean(
    item.title ||
    item.subtitle ||
    item.detail ||
    item.text ||
    item.link ||
    item.document.url ||
    item.points.some(Boolean) ||
    item.tags.some(Boolean),
  );
}

type Sections = Pick<PortfolioContent, 'sections' | 'category'>;

/** Whether a section belongs to the chosen category, rather than being kept for another one. */
export const isInUse = (section: Section, category: Category) =>
  section.categories.length === 0 || section.categories.includes(category);

export const sectionsInUse = ({ sections, category }: Sections): Section[] =>
  sections.filter((section) => isInUse(section, category));

/** Puts the sections in use in a new order; sections kept for other categories stay where they are. */
export function reorderInUse({ sections, category }: Sections, next: Section[]): Section[] {
  const queue = [...next];
  return sections.map((section) => (isInUse(section, category) ? queue.shift()! : section));
}

/** What visitors see: visible sections in use, with hidden and blank items left out. */
export function visibleSections(content: Sections): Section[] {
  return sectionsInUse(content)
    .filter((section) => section.visible)
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => item.visible && itemHasContent(section.kind, item)),
    }))
    .filter((section) => section.items.length > 0);
}

export const sectionTitle = (section: Pick<Section, 'title' | 'kind'>) =>
  section.title || SECTION_KINDS[section.kind].label;
