/**
 * FILE: src/app/(app)/college-admin/donations/page.tsx
 * PURPOSE: COLLEGE_ADMIN — live donation totals (SUM via donation_summary), donations table + CSV, manual-UPI confirmations, college gateway config.
 * TYPE: page
 * CALLED BY: sidebar nav (COLLEGE_ADMIN), UTR notification
 * CALLS: lib/scope → collegeScope, lib/supabase/admin (rpc donation_summary), lib/supabase/server (donations RLS college admin, payment_gateways), ManualConfirmButtons, GatewayForm, CsvButton
 * EXPORTS: default CollegeDonationsPage
 * CONTROL FLOW: scope → summary + paged rows + gateway row → render
 * SIZE: medium
 */
import { collegeScope } from '@/lib/scope';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { Card, CardHeader } from '@/components/ui/card';
import { EmptyState, PageHeader, StatCard } from '@/components/ui/display';
import { StatusBadge } from '@/components/ui/badge';
import { Pagination, Table, Td, Th, pageRange } from '@/components/ui/table';
import { ManualConfirmButtons } from '@/components/donations/ManualConfirmButtons';
import { GatewayForm } from '@/components/admin/AdminForms';
import { CsvButton } from '@/components/directory/CsvButton';
import { CollegeSwitcher } from '@/components/admin/CollegeSwitcher';
import { formatDate, formatINR } from '@/lib/utils';
import type { Donation, PaymentGateway } from '@/types/database';

export default async function CollegeDonationsPage({ searchParams }: { searchParams: Promise<{ page?: string; college?: string }> }) {
  const sp = await searchParams;
  const { collegeId, colleges } = await collegeScope(['COLLEGE_ADMIN'], sp.college);
  if (!collegeId) return <EmptyState title="No college assigned" />;
  const { page, from, to } = pageRange(sp.page);
  const supabase = await createClient();
  const [{ data: sum }, { data, count }, { data: gw }] = await Promise.all([
    createAdminClient().rpc('donation_summary', { cid: collegeId }),
    supabase.from('donations').select('*, donor:users(name, email)', { count: 'exact' }).eq('college_id', collegeId).neq('status', 'CREATED').order('created_at', { ascending: false }).range(from, to),
    supabase.from('payment_gateways').select('*').eq('college_id', collegeId).eq('provider', 'MANUAL_UPI').maybeSingle(),
  ]);
  const s = (sum ?? { paid_paise: 0, paid_count: 0, pending_count: 0, donors: 0 }) as { paid_paise: number; paid_count: number; pending_count: number; donors: number };
  const rows = (data ?? []) as (Donation & { donor: { name: string | null; email: string } | null })[];
  const g = gw as PaymentGateway | null;
  const csv = rows.map((d) => ({ date: formatDate(d.created_at), donor: d.donor?.name ?? '', email: d.donor?.email ?? '', amount_inr: d.amount_paise / 100, provider: d.provider, status: d.status, reference: d.provider_payment_id ?? d.meta?.utr ?? d.provider_order_id ?? '' }));
  return (
    <>
      <PageHeader title="Donations" action={<div className="flex gap-2"><CollegeSwitcher colleges={colleges} current={collegeId} /><CsvButton rows={csv} filename={`donations-page-${page}.csv`} /></div>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total received" value={formatINR(s.paid_paise)} icon="savings" testId="donation-total" />
        <StatCard label="Payments" value={s.paid_count} icon="receipt_long" />
        <StatCard label="Donors" value={s.donors} icon="group" />
        <StatCard label="Awaiting confirmation" value={s.pending_count} icon="hourglass_top" />
      </div>
      <div className="mt-6">
        {rows.length === 0 ? <EmptyState icon="volunteer_activism" title="No donations yet" /> : (
          <Table testId="college-donations-table"><thead><tr><Th>Date</Th><Th>Donor</Th><Th>Amount</Th><Th>Method / ref</Th><Th>Status</Th><Th /></tr></thead>
            <tbody>{rows.map((d) => (
              <tr key={d.id}><Td>{formatDate(d.created_at)}</Td><Td>{d.donor?.name ?? d.donor?.email}</Td><Td>{formatINR(d.amount_paise)}</Td>
                <Td className="font-code text-body-sm">{d.provider === 'MANUAL_UPI' ? `UPI · ${d.meta?.utr ?? 'no UTR yet'}` : `Razorpay · ${d.provider_payment_id ?? d.provider_order_id ?? ''}`}</Td>
                <Td><StatusBadge status={d.status} /></Td><Td>{d.provider === 'MANUAL_UPI' && d.status === 'PENDING' && d.meta?.utr && <ManualConfirmButtons donationId={d.id} />}</Td></tr>
            ))}</tbody></Table>
        )}
        <Pagination page={page} total={count ?? 0} basePath="/college-admin/donations" />
      </div>
      <Card className="mt-6">
        <CardHeader title="Zero-fee UPI collection" description="Donors pay your college UPI ID directly from any UPI app and submit the UTR; you confirm it here." />
        <GatewayForm provider="MANUAL_UPI" collegeId={collegeId} title="manual UPI" initial={{ isEnabled: g?.is_enabled ?? false, displayName: g?.display_name ?? 'Pay via any UPI app', vpa: g?.config?.vpa ?? '', payeeName: g?.config?.payee_name ?? '' }} />
      </Card>
    </>
  );
}
