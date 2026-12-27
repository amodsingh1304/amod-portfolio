import type { PortfolioContent } from '@/lib/content/schema';
import { itemHasContent, sectionTitle, sectionsInUse } from '@/lib/content/sections';

export type Step = {
  id: string;
  label: string;
  done: boolean;
  /** The dashboard tab where it is done. */
  tab: string;
};

/**
 * What makes a portfolio complete, in the order to do it. Parts the owner has hidden are left out:
 * hiding something is a choice, not unfinished work.
 */
export function stepsFor(content: PortfolioContent): Step[] {
  const { hero, about, contact, settings } = content;
  const shown = settings.hero;
  const step = (id: string, label: string, done: unknown, tab: string, wanted = true) =>
    wanted ? [{ id, label, done: Boolean(done), tab }] : [];

  return [
    ...step('photo', 'Add your photo', hero.logo, 'about', shown.showLogo),
    ...step('title', 'Add your job title', hero.title, 'about', settings.showHero && shown.showTitle),
    ...step('about', 'Write about yourself', about.content, 'about', settings.showHero && shown.showContent),
    ...sectionsInUse(content).flatMap((section) =>
      step(
        section.id,
        `Fill in ${sectionTitle(section)}`,
        section.items.some((item) => itemHasContent(section.kind, item)),
        `section-${section.id}`,
        section.visible,
      ),
    ),
    ...step(
      'contact',
      'Add a way to contact you',
      contact.email || contact.location || contact.github || contact.linkedin,
      'contact',
      settings.showContact,
    ),
  ];
}
