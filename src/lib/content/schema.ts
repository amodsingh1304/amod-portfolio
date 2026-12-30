import { z } from 'zod';
import { DESIGN_IDS } from '@/lib/content/designs';
import { THEME_IDS } from '@/lib/content/themes';
import { categoriesWith } from '@/lib/content/categories';
import { newId } from '@/lib/id';
import { safeUrl } from '@/lib/url';
import { EMAIL_PATTERN } from '@/lib/constants';

// ---------------------------------------------------------------------------
// Field helpers
// ---------------------------------------------------------------------------

/** null → missing, numbers → strings, so older or hand-edited data still parses. */
const looseString = (value: unknown) =>
  value === null ? undefined : typeof value === 'number' ? String(value) : value;

const text = (max: number) =>
  z.preprocess(looseString, z.string().trim().max(max, `Must be ${max} characters or fewer`).default(''));

/** A list of short strings; blank entries are dropped. A plain string is split into lines. */
const list = (maxLength: number, maxItems: number) =>
  z
    .preprocess(
      (value) => (typeof value === 'string' ? value.split('\n') : value === null ? undefined : value),
      z.array(text(maxLength)).max(maxItems, `At most ${maxItems} entries`).default([]),
    )
    .transform((items) => items.filter(Boolean));

const link = (options?: { allowRelative?: boolean }) =>
  text(2048).transform((value) => safeUrl(value, options));

const flag = z.boolean().default(true);

const itemId = z
  .preprocess(
    (value) => (typeof value === 'string' && value.trim() ? value.trim().slice(0, 64) : undefined),
    z.string().optional(),
  )
  .transform((value) => value ?? newId());

const email = text(254).refine(
  (value) => value === '' || EMAIL_PATTERN.test(value),
  'Enter a valid email address',
);

const documentSchema = z
  .object({
    url: link(),
    fileName: text(150),
  })
  .prefault({})
  .transform((doc) => (doc.url ? doc : { url: '', fileName: '' }));

// ---------------------------------------------------------------------------
// Content schema
// ---------------------------------------------------------------------------

export const CATEGORY_IDS = ['engineer', 'doctor', 'teacher', 'freelancer', 'student', 'other'] as const;

/** For portfolios saved before there were categories. */
export const DEFAULT_CATEGORY = 'engineer';

export const SECTION_KIND_IDS = [
  'skills',
  'experience',
  'education',
  'projects',
  'services',
  'testimonials',
  'certificates',
  'details',
  'text',
] as const;

/** One shape for every kind of item; sections.ts says which fields each kind uses. */
const itemSchema = z.object({
  id: itemId,
  title: text(200),
  subtitle: text(200),
  detail: text(200),
  period: text(60),
  text: text(5000),
  points: list(500, 50),
  tags: list(100, 60),
  link: link(),
  document: documentSchema,
  visible: flag,
});

const sectionSchema = z.object({
  /** Also the section's anchor on the page. */
  id: itemId,
  kind: z.enum(SECTION_KIND_IDS),
  title: text(60),
  intro: text(300),
  /** The categories it is shown for. Empty means all of them: a section the owner added. */
  categories: z.array(z.enum(CATEGORY_IDS)).max(CATEGORY_IDS.length).default([]),
  visible: flag,
  items: z.array(itemSchema).max(50, 'At most 50 entries').default([]),
});

/** Anchors the page itself uses. */
const RESERVED_ANCHORS = new Set(['about', 'contact', 'main', 'mobile-menu']);

const sectionsSchema = z
  .array(sectionSchema)
  .max(40, 'At most 40 sections, including those kept for other categories')
  .default([])
  .transform((sections) => {
    // Anchors must be unique and safe in a URL, whatever was sent.
    const used = new Set(RESERVED_ANCHORS);
    return sections.map((section) => {
      const ok = /^[a-z0-9-]+$/i.test(section.id) && !used.has(section.id);
      const id = ok ? section.id : newId();
      used.add(id);
      return { ...section, id };
    });
  });

const statisticSchema = z.object({ id: itemId, label: text(40), value: text(30) });

const heroSettingsSchema = z
  .object({
    showName: flag,
    showHeadline: flag,
    showTitle: flag,
    showContent: flag,
    showStatistics: flag,
    showLogo: flag,
    showButtons: flag,
  })
  .prefault({});

const contactSettingsSchema = z
  .object({
    showEmail: flag,
    showLocation: flag,
    showGithub: flag,
    showLinkedin: flag,
  })
  .prefault({});

export const contentSchema = z.object({
  category: z.enum(CATEGORY_IDS).default(DEFAULT_CATEGORY),
  theme: z.enum(THEME_IDS).default('sunset'),
  design: z.enum(DESIGN_IDS).default('classic'),
  hero: z
    .object({
      name: text(100),
      title: text(200),
      headline: text(300),
      logo: link({ allowRelative: true }),
    })
    .prefault({}),
  about: z
    .object({
      content: text(20000),
      statistics: z.array(statisticSchema).max(4, 'At most 4 statistics').default([]),
    })
    .prefault({}),
  sections: sectionsSchema,
  contact: z
    .object({
      email,
      location: text(150),
      github: link(),
      linkedin: link(),
    })
    .prefault({}),
  resume: documentSchema,
  settings: z
    .object({
      showHero: flag,
      showContact: flag,
      showResume: flag,
      hero: heroSettingsSchema,
      contact: contactSettingsSchema,
    })
    .prefault({}),
});

export type PortfolioContent = z.output<typeof contentSchema>;
export type Category = PortfolioContent['category'];
export type Section = PortfolioContent['sections'][number];
export type SectionKind = Section['kind'];
export type SectionItem = Section['items'][number];
export type Statistic = PortfolioContent['about']['statistics'][number];
export type DocumentRef = PortfolioContent['resume'];
export type ContentSettings = PortfolioContent['settings'];
export type HeroSettings = ContentSettings['hero'];
export type ContactSettings = ContentSettings['contact'];

// ---------------------------------------------------------------------------
// Legacy data
// ---------------------------------------------------------------------------

type UnknownRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const record = (value: unknown): UnknownRecord => (isRecord(value) ? value : {});

/** Moves the old parallel `showItems` / `showCategories` arrays onto each item as `visible`. */
function withVisibility(items: unknown, flags: unknown): unknown {
  if (!Array.isArray(items)) return items;
  const visibility = Array.isArray(flags) ? flags : [];
  return items.map((item, index) =>
    isRecord(item) && item.visible === undefined && typeof visibility[index] === 'boolean'
      ? { ...item, visible: visibility[index] }
      : item,
  );
}

/** Renames the fields of old items to the shared item shape. */
function mapItems(items: unknown, map: (item: UnknownRecord) => UnknownRecord): unknown {
  if (!Array.isArray(items)) return items;
  return items.map((item) => (isRecord(item) ? { id: item.id, visible: item.visible, ...map(item) } : item));
}

/** The four fixed numbers portfolios used to have, with the labels they were shown under. */
function legacyStatistics(input: unknown): unknown {
  if (Array.isArray(input) || input === undefined || input === null) return input;
  const { years, projects, technologies, satisfaction } = record(input);
  return [
    { id: 'years', label: 'Experience', value: years ? `${years} Years` : '' },
    { id: 'projects', label: 'Projects shipped', value: projects },
    { id: 'technologies', label: 'Stack surface area', value: technologies },
    { id: 'satisfaction', label: 'Client satisfaction', value: satisfaction },
  ];
}

/** The fixed Skills, Experience and Projects sections portfolios used to have. */
function legacySections(data: UnknownRecord, settings: UnknownRecord): UnknownRecord[] {
  const experience = isRecord(data.experience) ? [data.experience] : data.experience;
  return [
    {
      id: 'skills',
      kind: 'skills',
      title: 'Skills',
      intro: 'Technologies I use to build reliable, scalable solutions.',
      visible: settings.showSkills,
      items: mapItems(
        withVisibility(record(data.skills).categories, record(settings.skills).showCategories),
        ({ title, skills }) => ({ title, tags: skills }),
      ),
    },
    {
      id: 'experience',
      kind: 'experience',
      title: 'Experience',
      visible: settings.showExperience,
      items: mapItems(
        withVisibility(experience, record(settings.experience).showItems),
        ({ position, company, project, period, description, technologies }) => ({
          title: position,
          subtitle: company,
          detail: project,
          period,
          points: description,
          tags: technologies,
        }),
      ),
    },
    {
      id: 'projects',
      kind: 'projects',
      title: 'Projects',
      visible: settings.showProjects,
      items: mapItems(
        withVisibility(data.projects, record(settings.projects).showItems),
        ({ title, description, features, technologies, link, document }) => ({
          title,
          text: description,
          points: features,
          tags: technologies,
          link,
          document,
        }),
      ),
    },
  ];
}

/** Sections saved before they recorded their categories: recognised by their kind and heading. */
function withCategories(sections: unknown): unknown {
  if (!Array.isArray(sections)) return sections;
  return sections.map((section) =>
    isRecord(section) && section.categories === undefined
      ? { ...section, categories: categoriesWith(section.kind, section.title) }
      : section,
  );
}

/**
 * Accepts every shape this site has stored over time (separate hero/about, merged about, settings
 * arrays, fixed sections) and returns the current shape.
 */
export function migrateLegacyContent(input: unknown): UnknownRecord {
  const data = record(input);
  const hero = record(data.hero);
  const about = record(data.about);
  const settings = record(data.settings);

  return {
    ...data,
    hero: {
      name: hero.name ?? about.name,
      title: hero.title ?? about.title,
      headline: hero.headline ?? about.headline,
      logo: hero.logo ?? about.logo,
    },
    about: {
      content: about.content ?? hero.description,
      statistics: legacyStatistics(about.statistics ?? hero.statistics),
    },
    sections: withCategories(data.sections === undefined ? legacySections(data, settings) : data.sections),
    settings: {
      ...settings,
      showHero: settings.showHero ?? settings.showAbout,
      hero: { ...record(settings.about), ...record(settings.hero) },
    },
  };
}

/** Validates content in any stored shape. Unknown fields are dropped and links are sanitized. */
export function parseContent(input: unknown) {
  return contentSchema.safeParse(migrateLegacyContent(input));
}

/** Human-readable validation messages, e.g. `sections.0.title: Must be 200 characters or fewer`. */
export function describeIssues(error: z.ZodError, limit = 10): string[] {
  return error.issues.slice(0, limit).map((issue) => {
    const path = issue.path.join('.');
    return path ? `${path}: ${issue.message}` : issue.message;
  });
}
