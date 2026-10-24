/**
 * FILE: src/app/(app)/donations/page.tsx
 * PURPOSE: Give back — donate to own college (enabled gateways only) + personal donation history.
 * TYPE: page
 * CALLED BY: sidebar nav (ALUMNI), receipt notification
 * CALLS: lib/permissions → requireUser/collegeIdsFor, lib/payments → getEnabledProviders, lib/supabase/server (donations RLS own, institutions), DonateForm
 * EXPORTS: default DonationsPage
 * CONTROL FLOW: colleges → enabled providers each → form; history range query
 * SIZE: small
 */
import { collegeIdsFor, requireUser } from '@/lib/permissions';
import { getEnabledProviders } from '@/lib/payments';
import { createClient } from '@/lib/supabase/server';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { StatusBadge } from '@/components/ui/badge';
import { Pagination, Table, Td, Th, pageRange } from '@/components/ui/table';
import { DonateForm } from '@/components/donations/DonateForm';
import { formatDate, formatINR } from '@/lib/utils';
import type { Donation } from '@/types/database';

export default async function DonationsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const s = await requireUser();
  const { page, from, to } = pageRange((await searchParams).page);
  const supabase = await createClient();
  const ids = collegeIdsFor(s, ['ALUMNI', 'STUDENT']);
  const [{ data: inst }, { data, count }] = await Promise.all([
    supabase.from('institutions').select('id, name').in('id', ids.concat('00000000-0000-0000-0000-000000000000')),
    supabase.from('donations').select('*, college:institutions(name)', { count: 'exact' }).eq('donor_id', s.userId).order('created_at', { ascending: false }).range(from, to),
  ]);
  const colleges = await Promise.all((inst ?? []).map(async (c: { id: string; name: string }) => ({ ...c, providers: await getEnabledProviders(c.id) })));
  const rows = (data ?? []) as (Donation & { college: { name: string } | null })[];
  return (
    <>
      <PageHeader title="Give back" description="Support scholarships and campus initiatives at your college. Amounts in ₹ (INR)." />
      <Card className="mb-6"><CardHeader title="Make a donation" />{colleges.length ? <DonateForm colleges={colleges} /> : <EmptyState title="No college linked" />}</Card>
      <h2 className="mb-3 text-headline-sm">Your donations</h2>
      {rows.length === 0 ? <EmptyState icon="volunteer_activism" title="No donations yet" /> : (
        <Table testId="my-donations-table"><thead><tr><Th>Date</Th><Th>College</Th><Th>Amount</Th><Th>Method</Th><Th>Status</Th></tr></thead>
          <tbody>{rows.map((d) => <tr key={d.id}><Td>{formatDate(d.created_at)}</Td><Td>{d.college?.name}</Td><Td>{formatINR(d.amount_paise)}</Td><Td>{d.provider === 'MANUAL_UPI' ? 'UPI (manual)' : 'Razorpay'}</Td><Td><StatusBadge status={d.status} /></Td></tr>)}</tbody></Table>
      )}
      <Pagination page={page} total={count ?? 0} basePath="/donations" />
    </>
  );
}
