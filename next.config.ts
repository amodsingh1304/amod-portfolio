import { networkInterfaces } from 'node:os';
import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV !== 'production';

function originOf(url: string | undefined): string {
  try {
    return url ? new URL(url).origin : '';
  } catch {
    return '';
  }
}

// Uploaded PDFs and images are served from Supabase Storage. Older profile photos may live on Cloudinary.
const storageOrigin = originOf(process.env.SUPABASE_URL);

const contentSecurityPolicy = [
  "default-src 'self'",
  // Next.js inlines its bootstrap scripts; nonces would force every page to render per request.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://res.cloudinary.com ${storageOrigin}`.trim(),
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? ' ws: wss:' : ''}`,
  `frame-src 'self' ${storageOrigin}`.trim(),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  ...(isDev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]),
];

/** This computer's own addresses, so a phone on the same Wi-Fi can open the site while developing. */
const ownAddresses = () =>
  Object.values(networkInterfaces())
    .flatMap((addresses) => addresses ?? [])
    .filter(({ family, internal }) => family === 'IPv4' && !internal)
    .map(({ address }) => address);

const nextConfig: NextConfig = {
  ...(isDev && { allowedDevOrigins: ownAddresses() }),
  reactStrictMode: true,
  poweredByHeader: false,
  async redirects() {
    // Addresses from the single-owner version of the site.
    return [
      { source: '/admin/login', destination: '/login', permanent: true },
      { source: '/admin/forgot-password', destination: '/forgot-password', permanent: true },
      { source: '/admin/:path*', destination: '/dashboard', permanent: true },
      { source: '/admin', destination: '/dashboard', permanent: true },
    ];
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // Browsers must always see the newest one.
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
      {
        source: '/(dashboard|login|signup|forgot-password|auth)/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'Cache-Control', value: 'no-store' },
        ],
      },
    ];
  },
};

export default nextConfig;
