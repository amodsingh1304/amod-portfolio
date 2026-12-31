import type { MetadataRoute } from 'next';
import { SITE_THEME, THEMES } from '@/lib/content/themes';

/** What a phone or computer needs to install the site as an app. */
export default function manifest(): MetadataRoute.Manifest {
  const icon = { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' };
  return {
    // Never change the id: installed apps are recognised by it.
    id: '/',
    name: 'Portfolio',
    short_name: 'Portfolio',
    description: 'Create your own professional portfolio, and share it with one link.',
    lang: 'en',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f4f7ff',
    theme_color: THEMES[SITE_THEME].swatch[0],
    categories: ['business', 'productivity'],
    icons: [
      icon,
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      // Android cuts this one to its own shape, so its background reaches the edges.
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Dashboard', url: '/dashboard', icons: [icon] },
      { name: 'Inbox', url: '/dashboard/messages', icons: [icon] },
      { name: 'Published profiles', url: '/portfolios', icons: [icon] },
    ],
  };
}
