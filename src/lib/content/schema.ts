import { z } from 'zod';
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

const skillCategorySchema = z.object({
  id: itemId,
  title: text(100),
  skills: list(100, 60),
  visible: flag,
});

const experienceSchema = z.object({
  id: itemId,
  company: text(150),
  position: text(150),
  project: text(200),
  period: text(60),
  description: list(500, 50),
  technologies: list(60, 60),
  visible: flag,
});

const projectSchema = z.object({
  id: itemId,
  title: text(200),
  description: text(2000),
  technologies: list(60, 60),
  features: list(500, 50),
  link: link(),
  document: documentSchema,
  visible: flag,
});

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
      statistics: z
        .object({
          years: text(20),
          projects: text(20),
          technologies: text(20),
          satisfaction: text(20),
        })
        .prefault({}),
    })
    .prefault({}),
  skills: z
    .object({
      categories: z.array(skillCategorySchema).max(30, 'At most 30 skill categories').default([]),
    })
    .prefault({}),
  experience: z.array(experienceSchema).max(30, 'At most 30 experience entries').default([]),
  projects: z.array(projectSchema).max(50, 'At most 50 projects').default([]),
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
      showSkills: flag,
      showExperience: flag,
      showProjects: flag,
      showContact: flag,
      showResume: flag,
      hero: heroSettingsSchema,
      contact: contactSettingsSchema,
    })
    .prefault({}),
});

export type PortfolioContent = z.output<typeof contentSchema>;
export type SkillCategory = PortfolioContent['skills']['categories'][number];
export type ExperienceItem = PortfolioContent['experience'][number];
export type Project = PortfolioContent['projects'][number];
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

/**
 * Accepts every shape this site has stored over time (separate hero/about,
 * merged about, settings arrays) and returns the current shape.
 */
export function migrateLegacyContent(input: unknown): UnknownRecord {
  const data = record(input);
  const hero = record(data.hero);
  const about = record(data.about);
  const settings = record(data.settings);
  const experience = isRecord(data.experience) ? [data.experience] : data.experience;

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
      statistics: about.statistics ?? hero.statistics,
    },
    skills: {
      categories: withVisibility(record(data.skills).categories, record(settings.skills).showCategories),
    },
    experience: withVisibility(experience, record(settings.experience).showItems),
    projects: withVisibility(data.projects, record(settings.projects).showItems),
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

/** Human-readable validation messages, e.g. `projects.2.title: Must be 200 characters or fewer`. */
export function describeIssues(error: z.ZodError, limit = 10): string[] {
  return error.issues.slice(0, limit).map((issue) => {
    const path = issue.path.join('.');
    return path ? `${path}: ${issue.message}` : issue.message;
  });
}
