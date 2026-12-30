/**
 * FILE: src/app/(public)/jobs/[id]/page.tsx
 * PURPOSE: Public job detail (APPROVED, or own/staff via RLS).
 * TYPE: page
 * CALLED BY: /jobs list, notifications
 * CALLS: lib/supabase/server (jobs), components/jobs/JobDetail
 * EXPORTS: default JobPage, generateMetadata
 * CONTROL FLOW: id → select (RLS) → 404 or detail
 * SIZE: small
 */
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { JobDetail } from '@/components/jobs/JobDetail';
import { JsonLd } from '@/components/seo/JsonLd';
import { OG_IMAGE, metaDescription, siteUrl } from '@/lib/seo';
import type { Job } from '@/types/database';

const load = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from('jobs').select('*, college:institutions(name)').eq('id', id).maybeSingle();
  return data as (Job & { college: { name: string } | null }) | null;
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const job = await load((await params).id);
  if (!job) return { title: 'Job not found', robots: { index: false, follow: false } };
  const title = `${job.title} at ${job.company}`;
  const description = metaDescription(job.description);
  const isPublic = job.status === 'APPROVED';
  return {
    title,
    description,
    alternates: { canonical: `/jobs/${job.id}` },
    openGraph: { title, description, url: `/jobs/${job.id}`, type: 'article', images: [OG_IMAGE] },
    ...(isPublic ? {} : { robots: { index: false, follow: false } }),
  };
}

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const job = await load((await params).id);
  if (!job) notFound();
  const isPublic = job.status === 'APPROVED';
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: job.title,
    description: job.description,
    datePosted: job.created_at,
    url: `${siteUrl()}/jobs/${job.id}`,
    hiringOrganization: { '@type': 'Organization', name: job.company },
    jobLocation: {
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        addressLocality: job.location ?? job.college?.name ?? 'India',
        addressCountry: 'IN',
      },
    },
  };
  return (
    <div className="px-4 py-10">
      {isPublic && <JsonLd data={jsonLd} />}
      <JobDetail job={job} college={job.college?.name} />
    </div>
  );
}
