// Server-only content storage: Supabase when configured, else public/content.json.
import { writeFile, readFile } from 'fs/promises';
import { join } from 'path';
import { createClient } from '@supabase/supabase-js';
import { PortfolioContent, defaultContent, normalizeContent } from '@/lib/content';

export const CONTENT_FILE = join(process.cwd(), 'public', 'content.json');
export const TABLE = 'portfolio_content';
export const ROW_ID = 1;

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
export const supabase =
  supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

export async function ensureContentFile(): Promise<void> {
  try {
    await readFile(CONTENT_FILE, 'utf-8');
  } catch (error) {
    // File doesn't exist, create it with default content
    await writeFile(CONTENT_FILE, JSON.stringify(defaultContent, null, 2), 'utf-8');
  }
}

export async function readFromFile(): Promise<PortfolioContent> {
  await ensureContentFile();
  const content = await readFile(CONTENT_FILE, 'utf-8');
  return normalizeContent(JSON.parse(content));
}

// The content as currently published: the saved row, or the file if there is none.
export async function readContent(): Promise<PortfolioContent> {
  if (supabase) {
    const { data, error } = await supabase
      .from(TABLE)
      .select('data')
      .eq('id', ROW_ID)
      .maybeSingle();

    if (error) {
      console.error('Supabase read error:', error);
    } else if (data?.data) {
      return normalizeContent(data.data);
    }
  }
  return readFromFile();
}
