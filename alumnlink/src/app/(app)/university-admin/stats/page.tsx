/**
 * FILE: src/app/(app)/university-admin/stats/page.tsx
 * PURPOSE: UNIV_ADMIN — live overview of own university: colleges, members per college, pending verifications.
 * TYPE: page
 * CALLED BY: ROLE_HOME.UNIV_ADMIN
 * CALLS: lib/scope → universityScope/countOf, lib/supabase/admin (colleges)
 * EXPORTS: default UnivStatsPage
 * CONTROL FLOW: scope → colleges → per-college count queries → cards + table
 * SIZE: small
 */
import { countOf, universityScope } from '@/lib/scope';
import { createAdminClient } from '@/lib/supabase/admin';
import { EmptyState, PageHeader, StatCard } from '@/components/ui/display';
import { Table, Td, Th } from '@/components/ui/table';

export default async function UnivStatsPage() {
  const { universityId, name } = await universityScope();
  if (!universityId) return <EmptyState title="No university assigned" />;
  const { data } = await createAdminClient().from('institutions').select('id, name').eq('parent_institution_id', universityId).order('name').limit(100);
  const colleges = (data ?? []) as { id: string; name: string }[];
  const ids = colleges.map((c) => c.id).concat('00000000-0000-0000-0000-000000000000');
  const [perCollege, pending, students, alumni] = await Promise.all([
    Promise.all(colleges.map(async (c) => ({ ...c, students: await countOf('students', { college_id: c.id }), alumni: await countOf('alumni', { college_id: c.id }), pending: await countOf('verification_requests', { college_id: c.id, status: 'PENDING' }) }))),
    countOf('verification_requests', { college_id: ids, status: 'PENDING' }), countOf('students', { college_id: ids }), countOf('alumni', { college_id: ids }),
  ]);
  return (
    <>
      <PageHeader title={name ?? 'University'} description="Live overview across your colleges." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Colleges" value={colleges.length} icon="school" testId="univ-stat-colleges" />
        <StatCard label="Students" value={students} icon="group" />
        <StatCard label="Alumni" value={alumni} icon="workspace_premium" />
        <StatCard label="Pending verifications" value={pending} icon="hourglass_top" />
      </div>
      <div className="mt-8">
        {perCollege.length === 0 ? <EmptyState icon="school" title="No colleges yet" /> : (
          <Table testId="univ-college-table"><thead><tr><Th>College</Th><Th>Students</Th><Th>Alumni</Th><Th>Pending</Th></tr></thead>
            <tbody>{perCollege.map((c) => <tr key={c.id}><Td>{c.name}</Td><Td>{c.students}</Td><Td>{c.alumni}</Td><Td>{c.pending}</Td></tr>)}</tbody></Table>
        )}
      </div>
    </>
  );
}
