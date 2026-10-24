/**
 * FILE: src/app/(app)/university-admin/colleges/page.tsx
 * PURPOSE: UNIV_ADMIN — CRUD colleges under own university.
 * TYPE: page
 * CALLED BY: sidebar nav (UNIV_ADMIN)
 * CALLS: lib/scope → universityScope, lib/supabase/server (institutions children), components/admin/AdminForms
 * EXPORTS: default CollegesPage
 * CONTROL FLOW: universityScope → list children (paged) → add/delete
 * SIZE: small
 */
import { universityScope } from '@/lib/scope';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/card';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { Pagination, Table, Td, Th, pageRange } from '@/components/ui/table';
import { DeleteButton, InstitutionForm } from '@/components/admin/AdminForms';

export default async function CollegesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { universityId, name } = await universityScope();
  if (!universityId) return <EmptyState title="No university assigned" />;
  const { page, from, to } = pageRange((await searchParams).page);
  const supabase = await createClient();
  const { data, count } = await supabase.from('institutions').select('id, name, city, state, departments!departments_college_id_fkey(count)', { count: 'exact' })
    .eq('parent_institution_id', universityId).order('name').range(from, to);
  const rows = (data ?? []) as { id: string; name: string; city: string | null; state: string | null; departments: { count: number }[] }[];
  return (
    <>
      <PageHeader title="Colleges" description={`Colleges affiliated to ${name ?? 'your university'}.`} />
      <Card className="mb-6"><InstitutionForm kind="College" parentId={universityId} /></Card>
      {rows.length === 0 ? <EmptyState icon="school" title="No colleges yet" /> : (
        <Table testId="colleges-table">
          <thead><tr><Th>Name</Th><Th>Location</Th><Th>Departments</Th><Th /></tr></thead>
          <tbody>{rows.map((c) => (
            <tr key={c.id}><Td className="font-medium">{c.name}</Td><Td>{[c.city, c.state].filter(Boolean).join(', ') || '—'}</Td><Td>{c.departments[0]?.count ?? 0}</Td>
              <Td className="text-right"><DeleteButton id={c.id} kind="institution" label={c.name} /></Td></tr>
          ))}</tbody>
        </Table>
      )}
      <Pagination page={page} total={count ?? 0} basePath="/university-admin/colleges" />
    </>
  );
}
