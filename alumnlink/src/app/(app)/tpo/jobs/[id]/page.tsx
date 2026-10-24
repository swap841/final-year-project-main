/**
 * FILE: src/app/(app)/tpo/jobs/[id]/page.tsx
 * PURPOSE: TPO / College Admin — full job detail with approve/reject.
 * TYPE: page
 * CALLED BY: ApprovalList title links
 * CALLS: lib/permissions → requireRole (college scope), lib/supabase/server (jobs), components/approvals/ReviewButtons, components/jobs/JobDetail
 * EXPORTS: default TpoJobDetailPage
 * CONTROL FLOW: load job (RLS staff) → requireRole in its college → render detail + actions
 * SIZE: small
 */
import { notFound } from 'next/navigation';
import { requireRole } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { ReviewButtons } from '@/components/approvals/ReviewButtons';
import { JobDetail } from '@/components/jobs/JobDetail';
import type { Job } from '@/types/database';

export default async function TpoJobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from('jobs').select('*').eq('id', id).maybeSingle();
  const job = data as Job | null;
  if (!job) notFound();
  await requireRole(['TPO', 'COLLEGE_ADMIN'], { collegeId: job.college_id });
  return <JobDetail job={job} actions={job.status === 'PENDING' ? <ReviewButtons id={job.id} kind="job" /> : null} />;
}
