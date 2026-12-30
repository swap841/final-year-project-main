/**
 * FILE: src/lib/seo.ts
 * PURPOSE: Canonical site origin, shared SEO constants and small text helpers used by metadata,
 *          robots.ts, sitemap.ts and JSON-LD.
 * TYPE: lib
 * CALLED BY: app/layout.tsx, app/robots.ts, app/sitemap.ts, app/(public)/** pages, lib JSON-LD blocks
 * CALLS: process.env (APP_URL, NEXT_PUBLIC_APP_URL, Vercel system URLs)
 * EXPORTS: siteUrl(), metaDescription(text, max?), SITE_NAME, SITE_TITLE, SITE_DESCRIPTION, OG_IMAGE
 * CONTROL FLOW: 1. prefer a configured non-localhost APP_URL -> 2. Vercel production URL ->
 *              3. Vercel preview URL -> 4. localhost (dev)
 * SIZE: small
 */

export const SITE_NAME = 'AlumnLink';
export const SITE_TITLE = 'AlumnLink — Verified alumni network for Indian colleges';
export const SITE_DESCRIPTION =
  'Connect verified students, alumni, faculty and placement officers of your college. Jobs, events, mentorship and giving back.';
export const OG_IMAGE = {
  url: '/opengraph-image',
  width: 1200,
  height: 630,
  alt: 'AlumnLink — verified alumni network for Indian colleges',
};

const LOCAL_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

function trimSlash(value: string): string {
  return value.replace(/\/+$/, '');
}

/**
 * Absolute public origin for canonical/Open Graph/sitemap URLs.
 * In production (Vercel) this resolves to the real domain even if APP_URL is not set, because
 * VERCEL_PROJECT_PRODUCTION_URL is injected by the platform. A localhost APP_URL (copied from
 * .env.local) is only used as the last resort in local development.
 */
export function siteUrl(): string {
  const configured = trimSlash((process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || '').trim());
  if (configured && !LOCAL_ORIGIN.test(configured)) return configured;

  const vercelProduction = (process.env.VERCEL_PROJECT_PRODUCTION_URL || '').trim();
  if (vercelProduction) return `https://${trimSlash(vercelProduction)}`;

  const vercelPreview = (process.env.VERCEL_URL || '').trim();
  if (vercelPreview) return `https://${trimSlash(vercelPreview)}`;

  return configured || 'http://localhost:3000';
}

/** One-line meta description: collapses whitespace, cuts on a word boundary, adds an ellipsis. */
export function metaDescription(text: string, max = 155): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  const body = (lastSpace > Math.floor(max * 0.6) ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:–—-]+$/, '');
  return `${body}…`;
}
