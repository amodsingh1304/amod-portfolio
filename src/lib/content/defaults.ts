import { describeIssues, parseContent, type PortfolioContent } from '@/lib/content/schema';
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

/** What a new account starts with: their name and empty sections to fill in. */
export function starterContent(name: string): PortfolioContent {
  return toContent(
    {
      hero: { name: name.slice(0, 100), title: '', headline: '' },
      about: { content: '' },
      settings: { showResume: true },
    },
    'starter content',
  );
}

/** Every uploaded file the content points to. */
export function referencedFiles(content: PortfolioContent): string[] {
  return [
    content.resume.url,
    content.hero.logo,
    ...content.projects.map((project) => project.document.url),
  ].filter(Boolean);
}
