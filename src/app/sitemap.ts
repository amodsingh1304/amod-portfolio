import type { MetadataRoute } from 'next';
import { listPublishedUsernames } from '@/lib/portfolios';
import { getSiteUrl } from '@/lib/site';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = getSiteUrl();
  const portfolios = await listPublishedUsernames();
  return [
    { url: new URL('/', site).href, changeFrequency: 'daily', priority: 1 },
    { url: new URL('/portfolios', site).href, changeFrequency: 'daily', priority: 0.9 },
    { url: new URL('/about', site).href, changeFrequency: 'monthly', priority: 0.9 },
    ...['/contact', '/privacy', '/delete-account', '/report'].map((path) => ({
      url: new URL(path, site).href,
      changeFrequency: 'yearly' as const,
      priority: 0.2,
    })),
    ...portfolios.map(({ username, updatedAt }) => ({
      url: new URL(`/${username}`, site).href,
      lastModified: updatedAt,
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    })),
  ];
}
