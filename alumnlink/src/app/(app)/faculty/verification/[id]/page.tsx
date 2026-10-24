/**
 * FILE: src/app/(app)/faculty/verification/[id]/page.tsx
 * PURPOSE: Review one verification request — submitted data, ID card via short-lived signed URL, decision panel.
 * TYPE: page
 * CALLED BY: verification-queue "Open" link
 * CALLS: lib/supabase/server (request under RLS), lib/permissions → requireRole (college), lib/supabase/admin → storage.createSignedUrl (60 s), components/approvals/ReviewButtons → VerificationDecision
 * EXPORTS: default VerificationDetailPage
 * CONTROL FLOW: load (RLS) → requireRole FACULTY/COLLEGE_ADMIN in college → signed URL → render → decision → reviewVerification
 * SIZE: small
 */
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireRole } from '@/lib/permissions';
import { Card, CardHeader } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/badge';
import { PageHeader } from '@/components/ui/display';
import { VerificationDecision } from '@/components/approvals/ReviewButtons';
import { EXTERNAL_LINK_PROPS } from '@/lib/url-safety';
import { formatDateTime } from '@/lib/utils';
import type { VerificationRequest } from '@/types/database';

export default async function VerificationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from('verification_requests').select('*').eq('id', id).maybeSingle();
  const req = data as VerificationRequest | null;
  if (!req) notFound();
  await requireRole(['FACULTY', 'COLLEGE_ADMIN'], { collegeId: req.college_id });
  const signed = req.id_card_path ? await createAdminClient().storage.from('verification-docs').createSignedUrl(req.id_card_path, 60) : null;
  const url = signed?.data?.signedUrl ?? null;
  const isPdf = req.id_card_path?.endsWith('.pdf');
  return (
    <>
      <PageHeader title={String(req.submitted_data.full_name ?? 'Applicant')} description={`Submitted ${formatDateTime(req.created_at)}`} action={<StatusBadge status={req.status} />} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Submitted details" />
          <dl className="grid grid-cols-2 gap-4 text-body-md">
            {Object.entries(req.submitted_data).filter(([, v]) => v !== null && v !== '').map(([k, v]) => (
              <div key={k}><dt className="text-label-sm uppercase text-on-surface-variant">{k.replace(/_/g, ' ')}</dt><dd className="text-on-surface">{String(v)}</dd></div>
            ))}
          </dl>
          {req.review_notes && <p className="mt-4 rounded-lg bg-surface-container-low p-3 text-body-sm">Previous note: {req.review_notes}</p>}
        </Card>
        <Card>
          <CardHeader title="ID document" description="Link expires in 60 seconds — reload to refresh." />
          {!url ? <p className="text-body-md text-on-surface-variant">No document available.</p> : isPdf
            ? <a href={url} {...EXTERNAL_LINK_PROPS} className="text-secondary underline" data-testid="id-doc-link">Open PDF</a>
            // eslint-disable-next-line @next/next/no-img-element
            : <img src={url} alt="Submitted ID card" className="max-h-96 w-full rounded-xl border border-outline-variant object-contain" data-testid="id-doc-image" />}
        </Card>
      </div>
      {req.status === 'PENDING' && <Card className="mt-6"><VerificationDecision requestId={req.id} /></Card>}
    </>
  );
}
