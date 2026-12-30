/**
 * FILE: src/app/robots.ts
 * PURPOSE: /robots.txt — lets crawlers index public pages only and blocks the authenticated app,
 *          auth/onboarding flows, invite links, gated directory and the API. Points at /sitemap.xml.
 * TYPE: metadata route
 * CALLED BY: Next.js -> GET /robots.txt
 * CALLS: lib/seo -> siteUrl
 * EXPORTS: default robots()
 * CONTROL FLOW: static
 * SIZE: tiny
 */
import type { MetadataRoute } from 'next';
import { siteUrl } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/about', '/terms', '/privacy', '/jobs', '/events'],
      disallow: [
        '/api/',
        '/auth/',
        '/onboarding/',
        '/invite/',
        '/login',
        '/directory',
        '/dashboard',
        '/feed',
        '/messages',
        '/notifications',
        '/connections',
        '/mentorship',
        '/donations',
        '/profile',
        '/settings',
        '/mfa',
        '/college-admin',
        '/faculty',
        '/super-admin',
        '/tpo',
        '/university-admin',
        '/jobs/new',
        '/jobs/mine',
        '/events/new',
      ],
    },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
