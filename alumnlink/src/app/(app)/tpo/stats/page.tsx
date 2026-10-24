/**
 * FILE: src/app/(app)/tpo/stats/page.tsx
 * PURPOSE: TPO — placement aggregates for the college (alumni employment, top companies, job posts) — counts only.
 * TYPE: page
 * CALLED BY: sidebar nav (TPO)
 * CALLS: lib/scope → collegeScope/countOf, lib/supabase/admin (alumni company column)
 * EXPORTS: default TpoStatsPage
 * CONTROL FLOW: scope → counts + group companies in memory (aggregates only, no PII shown)
 * SIZE: small
 */
import { collegeScope, countOf } from '@/lib/scope';
import { createAdminClient } from '@/lib/supabase/admin';
import { EmptyState, PageHeader, StatCard } from '@/components/ui/display';
import { Table, Td, Th } from '@/components/ui/table';

export default async function TpoStatsPage({ searchParams }: { searchParams: Promise<{ college?: string }> }) {
  const { collegeId } = await collegeScope(['TPO', 'COLLEGE_ADMIN'], (await searchParams).college);
  if (!collegeId) return <EmptyState title="No college assigned" />;
  const [alumni, approved, pending, comp] = await Promise.all([
    countOf('alumni', { college_id: collegeId }), countOf('jobs', { college_id: collegeId, status: 'APPROVED' }), countOf('jobs', { college_id: collegeId, status: 'PENDING' }),
    createAdminClient().from('alumni').select('company').eq('college_id', collegeId).not('company', 'is', null).limit(5000),
  ]);
  const tally = new Map<string, number>();
  (comp.data ?? []).forEach((r: { company: string | null }) => { const k = (r.company ?? '').trim(); if (k) tally.set(k, (tally.get(k) ?? 0) + 1); });
  const top = Array.from(tally.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const employed = Array.from(tally.values()).reduce((a, b) => a + b, 0);
  return (
    <>
      <PageHeader title="Placement stats" description="Aggregated from verified alumni profiles." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Alumni" value={alumni} icon="workspace_premium" testId="tpo-stat-alumni" />
        <StatCard label="Alumni with employer listed" value={employed} icon="business_center" />
        <StatCard label="Live job posts" value={approved} icon="work" />
        <StatCard label="Awaiting review" value={pending} icon="hourglass_top" />
      </div>
      <h2 className="mb-3 mt-8 text-headline-sm">Top employers</h2>
      {top.length === 0 ? <EmptyState icon="business" title="No employer data yet" /> : (
        <Table testId="top-employers-table"><thead><tr><Th>Company</Th><Th>Alumni</Th></tr></thead>
          <tbody>{top.map(([c, n]) => <tr key={c}><Td>{c}</Td><Td>{n}</Td></tr>)}</tbody></Table>
      )}
    </>
  );
}
