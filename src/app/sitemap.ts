import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: new URL('/', getSiteUrl()).href, changeFrequency: 'monthly', priority: 1 }];
}
