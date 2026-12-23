import type { PortfolioContent } from '@/lib/content/schema';
import { sectionTitle, visibleSections } from '@/lib/content/sections';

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

/** The name and job title as visitors may see them: hidden ones are left out everywhere. */
export function publicIdentity({ hero, settings }: PortfolioContent, username: string) {
  const name = settings.hero.showName ? hero.name : '';
  return {
    /** Empty when hidden. */
    name,
    title: settings.showHero && settings.hero.showTitle ? hero.title : '',
    headline: settings.showHero && settings.hero.showHeadline ? hero.headline : '',
    /** Always something to call them by. */
    label: name || username,
  };
}

/** A plain-text summary for meta descriptions, made only from what the page shows. */
export function summaryOf(content: PortfolioContent, maxLength = 160): string {
  const { title, headline } = publicIdentity(content, '');
  const { showHero, hero } = content.settings;
  const intro = showHero && hero.showContent ? paragraphsOf(content.about.content)[0] : '';
  const text = (intro || headline || title).replace(/\s+/g, ' ').trim();
  return text.length > maxLength ? `${text.slice(0, maxLength - 1).trimEnd()}…` : text;
}

export function hasContactDetails({ contact, settings }: PortfolioContent): boolean {
  return (
    settings.showContact && Boolean(contact.email || contact.location || contact.github || contact.linkedin)
  );
}

/** Links to what is actually on the page. */
export function navItemsOf(content: PortfolioContent): NavItem[] {
  return [
    ...(content.settings.showHero ? [{ id: 'about', label: 'About' }] : []),
    ...visibleSections(content).map((section) => ({ id: section.id, label: sectionTitle(section) })),
    ...(hasContactDetails(content) ? [{ id: 'contact', label: 'Contact' }] : []),
  ];
}

/** The resume to offer visitors, or null when hidden or not uploaded. */
export function visibleResume({ resume, settings }: PortfolioContent) {
  return settings.showResume && resume.url ? resume : null;
}

/** Why a portfolio is too empty to show the public, or null when it is ready. */
export function publishProblem(content: PortfolioContent): string | null {
  if (!content.hero.name) return 'Add your name in the About tab and save before you publish.';
  return content.about.content || visibleSections(content).length > 0
    ? null
    : 'Your portfolio is still empty. Write an introduction or fill in a section, save, then publish.';
}
