import { z } from 'zod';
import type { PortfolioContent, SectionItem, SectionKind } from '@/lib/content/schema';
import {
  MAX_ITEMS,
  MAX_SECTIONS,
  SECTION_KINDS,
  addSection,
  emptyItem,
  sectionTitle,
  sectionsInUse,
} from '@/lib/content/sections';

// What was read in a resume, what the owner is offered to add, and adding it. Nothing here saves.

/** Anything too long is cut and anything of the wrong type is dropped: the owner checks it anyway. */
const text = (max: number) =>
  z
    .string()
    .catch('')
    .transform((value) => value.trim().slice(0, max).trim());
const texts = (max: number, count: number) =>
  z
    .array(text(max))
    .catch([])
    .transform((values) => [...new Set(values.filter(Boolean))].slice(0, count));
const items = <T extends z.ZodType>(item: T) => z.array(item).catch([]);

/** The answer asked from the AI, in words that say what belongs where. */
export const answerSchema = z.object({
  name: text(100),
  job_title: text(200),
  about: text(5000),
  location: text(150),
  skill_groups: items(z.object({ group: text(200), skills: texts(100, 60) })),
  experience: items(
    z.object({
      company: text(200),
      position: text(200),
      period: text(60),
      points: texts(500, 20),
      tools: texts(100, 30),
    }),
  ),
  education: items(z.object({ course: text(200), school: text(200), result: text(200), period: text(60) })),
  projects: items(
    z.object({ title: text(200), description: text(2000), points: texts(500, 20), tools: texts(100, 30) }),
  ),
  certificates: items(z.object({ title: text(200), given_by: text(200), year: text(60) })),
});
export type ResumeAnswer = z.output<typeof answerSchema>;
export type ProfileLinks = { github: string; linkedin: string };

type FoundItem = Partial<
  Pick<SectionItem, 'title' | 'subtitle' | 'detail' | 'period' | 'text' | 'points' | 'tags'>
>;
export type ResumeDetails = {
  name: string;
  title: string;
  about: string;
  location: string;
  github: string;
  linkedin: string;
  sections: { kind: SectionKind; items: FoundItem[] }[];
};

export function detailsFrom(answer: ResumeAnswer, links: ProfileLinks): ResumeDetails {
  return {
    name: answer.name,
    title: answer.job_title,
    about: answer.about,
    location: answer.location,
    ...links,
    sections: [
      {
        kind: 'skills',
        items: answer.skill_groups
          .filter((group) => group.skills.length)
          .map(({ group, skills }) => ({ title: group, tags: skills })),
      },
      {
        kind: 'experience',
        items: answer.experience
          .filter((job) => job.position || job.company)
          .map(({ position, company, period, points, tools }) => ({
            title: position,
            subtitle: company,
            period,
            points,
            tags: tools,
          })),
      },
      {
        kind: 'education',
        items: answer.education
          .filter((entry) => entry.course || entry.school)
          .map(({ course, school, result, period }) => ({
            title: course,
            subtitle: school,
            detail: result,
            period,
          })),
      },
      {
        kind: 'projects',
        items: answer.projects
          .filter((project) => project.title)
          .map(({ title, description, points, tools }) => ({
            title,
            text: description,
            points,
            tags: tools,
          })),
      },
      {
        kind: 'certificates',
        items: answer.certificates
          .filter((certificate) => certificate.title)
          .map(({ title, given_by, year }) => ({ title, subtitle: given_by, period: year })),
      },
    ],
  };
}

type Field = 'name' | 'title' | 'about' | 'location' | 'github' | 'linkedin';
const FIELDS: { key: Field; label: string }[] = [
  { key: 'name', label: 'Name' },
  { key: 'title', label: 'Title' },
  { key: 'about', label: 'About me' },
  { key: 'location', label: 'Location' },
  { key: 'github', label: 'GitHub' },
  { key: 'linkedin', label: 'LinkedIn' },
];

const currentValue = (content: PortfolioContent, key: Field): string =>
  key === 'about'
    ? content.about.content
    : key === 'name' || key === 'title'
      ? content.hero[key]
      : content.contact[key];

export type Suggestion = {
  id: string;
  title: string;
  lines: string[];
  /** What is there now and would be replaced. */
  replaces?: string;
  /** Looks like something that is already in the portfolio. */
  repeated?: boolean;
};
export type SuggestionGroup = { title: string; suggestions: Suggestion[] };

/** Ticked at first: whatever does not replace or repeat what is already there. */
export const startsTicked = (suggestion: Suggestion) => !suggestion.replaces && !suggestion.repeated;

const same = (a = '', b = '') => a.trim().toLowerCase() === b.trim().toLowerCase();
const idOf = (kind: SectionKind, index: number) => `${kind}-${index}`;

/** The section an entry of this kind goes in, if there is one already. */
const sectionFor = (content: PortfolioContent, kind: SectionKind) => {
  const ofKind = sectionsInUse(content).filter((section) => section.kind === kind);
  return ofKind.find((section) => section.visible) ?? ofKind[0];
};

export function suggestionsFor(content: PortfolioContent, found: ResumeDetails): SuggestionGroup[] {
  const you = FIELDS.flatMap(({ key, label }): Suggestion[] => {
    const now = currentValue(content, key);
    if (!found[key] || same(found[key], now)) return [];
    return [{ id: key, title: label, lines: [found[key]], ...(now ? { replaces: now } : {}) }];
  });

  const groups = found.sections.map(({ kind, items: entries }): SuggestionGroup => {
    const section = sectionFor(content, kind);
    const existing = sectionsInUse(content)
      .filter((other) => other.kind === kind)
      .flatMap((other) => other.items);
    const known = new Set(existing.flatMap((item) => item.tags.map((tag) => tag.trim().toLowerCase())));
    return {
      title: section ? sectionTitle(section) : SECTION_KINDS[kind].label,
      suggestions: entries.map((entry, index) => {
        const repeated =
          kind === 'skills'
            ? Boolean(entry.tags?.every((tag) => known.has(tag.toLowerCase())))
            : existing.some(
                (item) => same(item.title, entry.title) && same(item.subtitle, entry.subtitle ?? ''),
              );
        const under = [entry.title ? entry.subtitle : '', entry.detail, entry.period].filter(Boolean);
        const lines = [under.join(' · '), entry.text, ...(entry.points ?? []), entry.tags?.join(', ')];
        return {
          id: idOf(kind, index),
          title: entry.title || entry.subtitle || SECTION_KINDS[kind].label,
          lines: lines.filter((line): line is string => Boolean(line)),
          ...(repeated ? { repeated } : {}),
        };
      }),
    };
  });

  return [{ title: 'About you', suggestions: you }, ...groups].filter((group) => group.suggestions.length);
}

/** The content with the chosen suggestions added. Entries join a section of their kind, or a new one. */
export function addSuggestions(
  content: PortfolioContent,
  found: ResumeDetails,
  chosen: ReadonlySet<string>,
): PortfolioContent {
  const pick = (key: Field) => (chosen.has(key) ? found[key] : currentValue(content, key));
  let next: PortfolioContent = {
    ...content,
    hero: { ...content.hero, name: pick('name'), title: pick('title') },
    about: { ...content.about, content: pick('about') },
    contact: {
      ...content.contact,
      location: pick('location'),
      github: pick('github'),
      linkedin: pick('linkedin'),
    },
  };

  for (const { kind, items: entries } of found.sections) {
    const added = entries
      .filter((_, index) => chosen.has(idOf(kind, index)))
      .map((entry): SectionItem => ({ ...emptyItem(), ...entry }));
    if (added.length === 0) continue;
    if (!sectionFor(next, kind)) {
      if (sectionsInUse(next).length >= MAX_SECTIONS) continue;
      next = { ...next, sections: addSection(next.sections, kind) };
    }
    const target = sectionFor(next, kind)!;
    next = {
      ...next,
      sections: next.sections.map((section) =>
        section === target
          ? { ...section, items: [...section.items, ...added].slice(0, MAX_ITEMS) }
          : section,
      ),
    };
  }
  return next;
}
