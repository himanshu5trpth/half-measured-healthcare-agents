const rawBase =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL) ||
  '/half-measured-healthcare-agents/';

/** Base path guaranteed to end with a single trailing slash. */
export const BASE = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

/** Prefix a site-relative path with BASE, preserving external URLs and hashes. */
export function withBase(path: string): string {
  if (!path) return BASE;
  if (/^(https?:|mailto:|tel:|data:|blob:|#)/i.test(path)) return path;
  if (path.startsWith(BASE)) return path;
  const trimmed = path.startsWith('/') ? path.slice(1) : path;
  return `${BASE}${trimmed}`;
}
