/**
 * FILE: src/app/(app)/super-admin/colleges/page.tsx
 * PURPOSE: SUPER_ADMIN — add colleges directly under any university and see every college on the platform.
 * TYPE: page
 * CALLED BY: sidebar nav (SUPER_ADMIN → Colleges)
 * CALLS: lib/permissions → requireRole, lib/supabase/server (institutions + departments count), components/admin/AdminForms (InstitutionForm, DeleteButton)
 * EXPORTS: default SuperAdminCollegesPage
 * CONTROL FLOW: requireRole → universities for the picker + paginated colleges → form → createInstitution (RLS inst_insert)
 * SIZE: small
 */
import Link from 'next/link';
import { requireRole } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/card';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { Pagination, Table, Td, Th, pageRange } from '@/components/ui/table';
import { DeleteButton, InstitutionForm } from '@/components/admin/AdminForms';
import { formatDate } from '@/lib/utils';

type Row = { id: string; name: string; city: string | null; state: string | null; created_at: string; parent_institution_id: string | null; departments: { count: number }[] };

export default async function SuperAdminCollegesPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireRole(['SUPER_ADMIN']);
  const { page, from, to } = pageRange((await searchParams).page);
  const supabase = await createClient();
  const [{ data: unis }, { data, count }] = await Promise.all([
    supabase.from('institutions').select('id, name').eq('type', 'UNIVERSITY').order('name').limit(500),
    supabase.from('institutions').select('id, name, city, state, created_at, parent_institution_id, departments!departments_college_id_fkey(count)', { count: 'exact' })
      .eq('type', 'COLLEGE').order('name').range(from, to),
  ]);
  const universities = (unis ?? []) as { id: string; name: string }[];
  const uniName = new Map(universities.map((u) => [u.id, u.name]));
  const rows = (data ?? []) as Row[];
  return (
    <>
      <PageHeader title="Colleges" description="Add a college under any university. Then add its College Admin, faculty and TPO from Add staff." />
      {universities.length === 0
        ? <EmptyState icon="account_balance" title="Add a university first" description="Colleges belong to a university." action={<Link href="/super-admin/universities" className="text-secondary underline">Go to universities</Link>} />
        : <Card className="mb-6"><InstitutionForm kind="College" parents={universities} /></Card>}
      {rows.length === 0 ? <EmptyState icon="school" title="No colleges yet" description="Colleges you add appear here and students can pick them at sign-up." /> : (
        <Table testId="colleges-table">
          <thead><tr><Th>College</Th><Th>University</Th><Th>Location</Th><Th>Departments</Th><Th>Added</Th><Th /></tr></thead>
          <tbody>{rows.map((c) => (
            <tr key={c.id}><Td className="font-medium">{c.name}</Td><Td>{uniName.get(c.parent_institution_id ?? '') ?? '—'}</Td><Td>{[c.city, c.state].filter(Boolean).join(', ') || '—'}</Td>
              <Td>{c.departments[0]?.count ?? 0}</Td><Td>{formatDate(c.created_at)}</Td><Td className="text-right"><DeleteButton id={c.id} kind="institution" label={c.name} /></Td></tr>
          ))}</tbody>
        </Table>
      )}
      <Pagination page={page} total={count ?? 0} basePath="/super-admin/colleges" />
    </>
  );
}
