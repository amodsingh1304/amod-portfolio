import 'server-only';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { cache } from 'react';
import { getSupabase } from '@/lib/supabase';
import { describeIssues, parseContent, type PortfolioContent } from '@/lib/content/schema';
import seed from '@/lib/content/seed.json';

const TABLE = 'portfolio_content';
const ROW_ID = 1;
/** Local stand-in for Supabase during development. Git-ignored. */
const LOCAL_FILE = join(process.cwd(), '.data', 'content.json');

/** Thrown when saved content cannot be read, so callers never show or overwrite it with defaults. */
export class ContentUnavailableError extends Error {
  override name = 'ContentUnavailableError';
}

/** Thrown when there is nowhere to save content (production without Supabase). */
export class StorageNotConfiguredError extends Error {
  override name = 'StorageNotConfiguredError';
}

function toContent(raw: unknown, source: string): PortfolioContent {
  const result = parseContent(raw);
  if (!result.success) {
    console.error(`Stored content from ${source} is invalid:`, describeIssues(result.error));
    throw new ContentUnavailableError(`Stored content from ${source} is invalid`);
  }
  return result.data;
}

/** The content shipped with the code, shown until something is saved. */
export function getDefaultContent(): PortfolioContent {
  return toContent(seed, 'seed.json');
}

const canUseLocalFile = () => process.env.NODE_ENV !== 'production';

/** The published content. Throws ContentUnavailableError if storage fails; never silently falls back. */
export async function readContent(): Promise<PortfolioContent> {
  const supabase = getSupabase();

  if (supabase) {
    const { data, error } = await supabase.from(TABLE).select('data').eq('id', ROW_ID).maybeSingle();
    if (error) {
      console.error('Supabase read failed:', error.message);
      throw new ContentUnavailableError('Could not read content from Supabase');
    }
    return data?.data ? toContent(data.data, 'Supabase') : getDefaultContent();
  }

  if (canUseLocalFile()) {
    try {
      return toContent(JSON.parse(await readFile(LOCAL_FILE, 'utf-8')), LOCAL_FILE);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }

  return getDefaultContent();
}

/** `readContent`, deduplicated within one render (page, metadata and social image share one read). */
export const getPublishedContent = cache(readContent);

export async function saveContent(content: PortfolioContent): Promise<void> {
  const supabase = getSupabase();

  if (supabase) {
    const { error } = await supabase.from(TABLE).upsert({ id: ROW_ID, data: content });
    if (error) {
      console.error('Supabase save failed:', error.message);
      throw new Error('Could not save content to Supabase');
    }
    return;
  }

  if (!canUseLocalFile()) {
    throw new StorageNotConfiguredError('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to save content.');
  }

  await mkdir(dirname(LOCAL_FILE), { recursive: true });
  await writeFile(LOCAL_FILE, JSON.stringify(content, null, 2), 'utf-8');
}

/** Every uploaded file the content points to. */
export function referencedFiles(content: PortfolioContent): string[] {
  return [
    content.resume.url,
    content.hero.logo,
    ...content.projects.map((project) => project.document.url),
  ].filter(Boolean);
}
