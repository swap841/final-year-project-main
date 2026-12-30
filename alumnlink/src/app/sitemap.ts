/**
 * FILE: src/app/sitemap.ts
 * PURPOSE: /sitemap.xml — public pages plus approved jobs and public approved events, read through the
 *          cookie-less anon client so RLS still decides what is public. Revalidated hourly.
 * TYPE: metadata route
 * CALLED BY: Next.js -> GET /sitemap.xml
 * CALLS: lib/seo -> siteUrl; lib/supabase/server -> createAnonClient (jobs, events)
 * EXPORTS: default sitemap(), revalidate
 * CONTROL FLOW: static pages -> jobs (APPROVED, max 5000) + events (APPROVED, PUBLIC, max 5000) -> DB
 *              unreachable -> static pages only (never fails the build)
 * SIZE: small
 */
import type { MetadataRoute } from 'next';
import { createAnonClient } from '@/lib/supabase/server';
import { siteUrl } from '@/lib/seo';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const now = new Date();
  const staticPages: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/jobs`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${base}/events`, lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: `${base}/about`, lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${base}/terms`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
  ];

  try {
    const supabase = createAnonClient();
    const [{ data: jobs }, { data: events }] = await Promise.all([
      supabase
        .from('jobs')
        .select('id, created_at')
        .eq('status', 'APPROVED')
        .order('created_at', { ascending: false })
        .limit(5000),
      supabase
        .from('events')
        .select('id, created_at')
        .eq('status', 'APPROVED')
        .eq('visibility', 'PUBLIC')
        .order('created_at', { ascending: false })
        .limit(5000),
    ]);

    const jobEntries: MetadataRoute.Sitemap = (jobs ?? []).map((j: { id: string; created_at: string }) => ({
      url: `${base}/jobs/${j.id}`,
      lastModified: new Date(j.created_at),
      changeFrequency: 'weekly',
      priority: 0.7,
    }));
    const eventEntries: MetadataRoute.Sitemap = (events ?? []).map((e: { id: string; created_at: string }) => ({
      url: `${base}/events/${e.id}`,
      lastModified: new Date(e.created_at),
      changeFrequency: 'weekly',
      priority: 0.6,
    }));
    return [...staticPages, ...jobEntries, ...eventEntries];
  } catch {
    return staticPages;
  }
}
