import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import type { ReactNode } from 'react';
import ServiceWorker from '@/components/site/ServiceWorker';
import { SITE_THEME, THEMES } from '@/lib/content/themes';
import { getSiteUrl } from '@/lib/site';
import './globals.css';

const inter = Inter({ subsets: ['latin'], display: 'swap' });

export const metadata: Metadata = {
  metadataBase: getSiteUrl(),
  title: { default: 'Portfolio', template: '%s' },
  appleWebApp: { title: 'Portfolio' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: THEMES[SITE_THEME].swatch[0],
  colorScheme: 'light',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className={inter.className}>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-amber-500 focus:px-4 focus:py-2 focus:text-on-accent"
        >
          Skip to content
        </a>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
