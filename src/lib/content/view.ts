import type { PortfolioContent } from '@/lib/content/schema';

export type NavItem = { id: string; label: string };

/** Two-letter initials for the avatar fallback. */
export function initialsOf(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '·';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** Paragraphs separated by blank lines. */
export function paragraphsOf(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

/** A plain-text summary for meta descriptions. */
export function summaryOf(content: PortfolioContent, maxLength = 160): string {
  const source = paragraphsOf(content.about.content)[0] || content.hero.headline || content.hero.title;
  const text = source.replace(/\s+/g, ' ').trim();
  return text.length > maxLength ? `${text.slice(0, maxLength - 1).trimEnd()}…` : text;
}

export function navItemsOf({ settings }: PortfolioContent): NavItem[] {
  return [
    { id: 'about', label: 'About', show: settings.showHero },
    { id: 'skills', label: 'Skills', show: settings.showSkills },
    { id: 'experience', label: 'Experience', show: settings.showExperience },
    { id: 'projects', label: 'Projects', show: settings.showProjects },
    { id: 'contact', label: 'Contact', show: settings.showContact },
  ]
    .filter((item) => item.show)
    .map(({ id, label }) => ({ id, label }));
}

/** The resume to offer visitors, or null when hidden or not uploaded. */
export function visibleResume({ resume, settings }: PortfolioContent) {
  return settings.showResume && resume.url ? resume : null;
}

/** Why a portfolio is too empty to show the public, or null when it is ready. */
export function publishProblem({
  hero,
  about,
  skills,
  experience,
  projects,
}: PortfolioContent): string | null {
  if (!hero.name) return 'Add your name in the About tab and save before you publish.';
  const hasSomething =
    Boolean(about.content) ||
    skills.categories.some((category) => category.visible && category.skills.length > 0) ||
    experience.some((item) => item.visible) ||
    projects.some((project) => project.visible);
  return hasSomething
    ? null
    : 'Your portfolio is still empty. Add an introduction, a skill, a job or a project, save, then publish.';
}
