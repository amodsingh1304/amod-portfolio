import { applyCategory } from '@/lib/content/categories';
import { describeIssues, parseContent, type Category, type PortfolioContent } from '@/lib/content/schema';
import seed from '@/lib/content/seed.json';

/** Parses content that must be valid, such as the bundled example. */
export function toContent(raw: unknown, source: string): PortfolioContent {
  const result = parseContent(raw);
  if (!result.success) {
    console.error(`Content from ${source} is invalid:`, describeIssues(result.error));
    throw new Error(`Content from ${source} is invalid`);
  }
  return result.data;
}

/** The example portfolio shown at /demo and used by tests. */
export function demoContent(): PortfolioContent {
  return toContent(seed, 'seed.json');
}

/** What a new account starts with: their name, and their category's sections to fill in. */
export function starterContent(name: string, category: Category, title = ''): PortfolioContent {
  const empty = toContent({ hero: { name, title }, sections: [] }, 'starter content');
  return applyCategory(empty, category);
}

/** Every uploaded file the content points to. */
export function referencedFiles(content: PortfolioContent): string[] {
  return [
    content.resume.url,
    content.hero.logo,
    ...content.sections.flatMap((section) => section.items.map((item) => item.document.url)),
  ].filter(Boolean);
}
