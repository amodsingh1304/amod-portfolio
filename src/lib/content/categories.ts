import type { Category, PortfolioContent, Section, SectionKind, Statistic } from '@/lib/content/schema';
import { addSection, reorderInUse, sectionsInUse } from '@/lib/content/sections';
import { newId } from '@/lib/id';

type CategorySpec = {
  label: string;
  examples: string;
  /** The sections a new portfolio starts with, in order. */
  sections: { kind: SectionKind; title: string }[];
  /** Labels for the headline numbers beside the introduction. */
  statistics: string[];
};

/**
 * What people pick when they create a portfolio. It only decides the starting sections; anyone can
 * add, rename or remove any section afterwards. To add a category, add its id to CATEGORY_IDS in
 * schema.ts and describe it here.
 */
export const CATEGORIES: Record<Category, CategorySpec> = {
  engineer: {
    label: 'Engineer',
    examples: 'Software, civil, mechanical, electrical',
    sections: [
      { kind: 'skills', title: 'Skills' },
      { kind: 'projects', title: 'Projects' },
      { kind: 'experience', title: 'Experience' },
      { kind: 'education', title: 'Education' },
      { kind: 'certificates', title: 'Certificates' },
    ],
    statistics: ['Experience', 'Projects completed'],
  },
  doctor: {
    label: 'Doctor',
    examples: 'Doctor, dentist, nurse, physiotherapist',
    sections: [
      { kind: 'skills', title: 'Specialities' },
      { kind: 'education', title: 'Qualifications' },
      { kind: 'experience', title: 'Experience' },
      { kind: 'details', title: 'Clinic & timings' },
    ],
    statistics: ['Experience', 'Patients treated'],
  },
  teacher: {
    label: 'Teacher',
    examples: 'School, college, coaching, trainer',
    sections: [
      { kind: 'skills', title: 'Subjects' },
      { kind: 'education', title: 'Qualifications' },
      { kind: 'experience', title: 'Experience' },
      { kind: 'certificates', title: 'Achievements' },
    ],
    statistics: ['Experience', 'Students taught'],
  },
  freelancer: {
    label: 'Freelancer',
    examples: 'Marketing, video, writing, consulting',
    sections: [
      { kind: 'services', title: 'Services' },
      { kind: 'projects', title: 'Past work' },
      { kind: 'testimonials', title: 'Testimonials' },
    ],
    statistics: ['Experience', 'Happy clients'],
  },
  student: {
    label: 'Student',
    examples: 'Student, fresher, intern',
    sections: [
      { kind: 'education', title: 'Education' },
      { kind: 'projects', title: 'Projects' },
      { kind: 'skills', title: 'Skills' },
      { kind: 'certificates', title: 'Certificates' },
    ],
    statistics: [],
  },
  other: {
    label: 'Other',
    examples: 'Any other work: tell us what you do',
    sections: [
      { kind: 'experience', title: 'Experience' },
      { kind: 'services', title: 'Services' },
    ],
    statistics: ['Experience'],
  },
};

/** The categories that start with this section. "Experience" is shared by several, for example. */
export function categoriesWith(kind: unknown, title: unknown): Category[] {
  return (Object.keys(CATEGORIES) as Category[]).filter((id) =>
    CATEGORIES[id].sections.some((section) => section.kind === kind && section.title === title),
  );
}

/**
 * Switches category: its sections are shown and other categories' sections are set aside, with
 * everything written in them, until their category is chosen again. Sections the owner added
 * themselves always stay.
 */
export function applyCategory(content: PortfolioContent, category: Category): PortfolioContent {
  let { sections } = content;
  const spec = CATEGORIES[category].sections;
  for (const { kind, title } of spec) {
    const exists = sections.some(
      (section) =>
        section.kind === kind &&
        (section.categories.includes(category) ||
          (section.categories.length === 0 && section.title === title)),
    );
    if (!exists) sections = addSection(sections, kind, { title, categories: categoriesWith(kind, title) });
  }

  // The first time a category is used, its sections go in their usual order, then the owner's own.
  if (sections !== content.sections) {
    const rank = (section: Section) => {
      const index = spec.findIndex(({ kind }) => kind === section.kind);
      return section.categories.length > 0 && index >= 0 ? index : spec.length;
    };
    const ordered = sectionsInUse({ sections, category }).sort((a, b) => rank(a) - rank(b));
    sections = reorderInUse({ sections, category }, ordered);
  }

  return {
    ...content,
    category,
    sections,
    about: { ...content.about, statistics: statisticsFor(content.about.statistics, category) },
  };
}

/** Numbers already filled in stay; unused labels are swapped for the category's own. */
function statisticsFor(current: Statistic[], category: Category): Statistic[] {
  const filled = current.filter((stat) => stat.value);
  const missing = CATEGORIES[category].statistics.filter(
    (label) => !filled.some((stat) => stat.label === label),
  );
  return [...filled, ...missing.map((label) => ({ id: newId(), label, value: '' }))].slice(0, 4);
}
