const LOCAL_URL = 'http://localhost:3000';

/**
 * The public address of the site, for canonical links, the sitemap and social
 * cards. Set NEXT_PUBLIC_SITE_URL; on Vercel the production domain is used.
 */
export function getSiteUrl(): URL {
  const vercelDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const raw = process.env.NEXT_PUBLIC_SITE_URL || (vercelDomain ? `https://${vercelDomain}` : LOCAL_URL);
  try {
    return new URL(raw);
  } catch {
    return new URL(LOCAL_URL);
  }
}
