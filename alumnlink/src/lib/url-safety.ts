/**
 * FILE: src/lib/url-safety.ts
 * PURPOSE: Allow only safe http(s) URLs; block javascript:/data:, embedded credentials, private/localhost hosts.
 * TYPE: lib
 * CALLED BY: lib/validators.ts (apply_url), components/messaging/LinkifiedText.tsx, app/(public)/jobs/[id]/page.tsx
 * CALLS: none
 * EXPORTS: safeUrl(input): string | null; isPrivateHost(host): boolean; EXTERNAL_LINK_PROPS
 * CONTROL FLOW: 1. length check → 2. URL parse → 3. protocol/credential/host checks → 4. return normalised href or null
 * SIZE: small
 */
export const EXTERNAL_LINK_PROPS = { target: '_blank', rel: 'noopener noreferrer nofollow' } as const;

export function isPrivateHost(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (h === '::1' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80')) return h.includes(':');
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
}

export function safeUrl(input: string | null | undefined): string | null {
  if (!input) return null;
  const raw = input.trim();
  if (raw.length === 0 || raw.length > 2048) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (url.username || url.password) return null;
  if (isPrivateHost(url.hostname)) return null;
  return url.toString();
}
