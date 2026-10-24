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
import type { Job } from '@/types/database';

const load = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from('jobs').select('*, college:institutions(name)').eq('id', id).maybeSingle();
  return data as (Job & { college: { name: string } | null }) | null;
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const job = await load((await params).id);
  return job ? { title: `${job.title} at ${job.company}`, description: job.description.slice(0, 150) } : { title: 'Job not found' };
}

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const job = await load((await params).id);
  if (!job) notFound();
  return <div className="px-4 py-10"><JobDetail job={job} college={job.college?.name} /></div>;
}
