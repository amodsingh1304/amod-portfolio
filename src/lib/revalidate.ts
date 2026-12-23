import 'server-only';
import { revalidatePath } from 'next/cache';

/** Refreshes every cached page that shows these portfolios: their own and the sitemap. */
export function revalidatePortfolios(...usernames: string[]) {
  for (const username of usernames) revalidatePath(`/${username}`);
  revalidatePath('/sitemap.xml');
}
