const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const HTTP_SCHEME = /^https?:\/\//i;
// Whitespace or control characters never belong in a link and are a common way to sneak past filters.
const UNSAFE_CHARS = /[\s\u0000-\u001f\u007f\\]/;

type SafeUrlOptions = {
  /** Allow same-site paths such as `/uploads/photo.jpg`. */
  allowRelative?: boolean;
};

/**
 * Returns the value as a safe http(s) link, or '' when it is empty or unsafe.
 * A bare domain such as `github.com/me` gets `https://` added. Other schemes
 * (javascript:, data:, mailto: …) are rejected.
 */
export function safeUrl(value: unknown, { allowRelative = false }: SafeUrlOptions = {}): string {
  const link = typeof value === 'string' ? value.trim() : '';
  if (!link || UNSAFE_CHARS.test(link)) return '';

  if (link.startsWith('/')) {
    return allowRelative && !link.startsWith('//') ? link : '';
  }

  const candidate = HTTP_SCHEME.test(link) ? link : HAS_SCHEME.test(link) ? '' : `https://${link}`;
  if (!candidate) return '';

  try {
    const url = new URL(candidate);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    if (!url.hostname.includes('.') && url.hostname !== 'localhost') return '';
    return candidate;
  } catch {
    return '';
  }
}

/** Adds `?download=<name>` so Supabase Storage serves the file as an attachment. */
export function downloadUrl(url: string, fileName: string): string {
  const name = fileName || 'document.pdf';
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}download=${encodeURIComponent(name)}`;
}

/**
 * A path on this site to continue to after signing in: never another site. The value is resolved
 * the way a browser would, because browsers ignore tabs and newlines and treat `\\` as `/`, so
 * something like `/<tab>/evil.example` looks local but is not.
 */
export function safeNextPath(value: unknown, fallback = '/dashboard'): string {
  if (typeof value !== 'string' || !value.startsWith('/')) return fallback;
  const base = 'http://this-site.invalid';
  try {
    const url = new URL(value, base);
    const path = `${url.pathname}${url.search}${url.hash}`;
    // `/.//evil.example` resolves to the path `//evil.example`, which would leave the site next time.
    return url.origin === base && !path.startsWith('//') ? path : fallback;
  } catch {
    return fallback;
  }
}
