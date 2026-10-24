/**
 * FILE: src/app/(app)/college-admin/departments/page.tsx
 * PURPOSE: COLLEGE_ADMIN — add/delete departments.
 * TYPE: page
 * CALLED BY: sidebar nav (COLLEGE_ADMIN)
 * CALLS: lib/scope → collegeScope, lib/supabase/server (departments), components/admin/AdminForms
 * EXPORTS: default DepartmentsPage
 * CONTROL FLOW: scope → departments list → forms
 * SIZE: small
 */
import { collegeScope } from '@/lib/scope';
import { createClient } from '@/lib/supabase/server';
import { Card } from '@/components/ui/card';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { Table, Td, Th } from '@/components/ui/table';
import { DeleteButton, DepartmentForm } from '@/components/admin/AdminForms';
import { CollegeSwitcher } from '@/components/admin/CollegeSwitcher';

export default async function DepartmentsPage({ searchParams }: { searchParams: Promise<{ college?: string }> }) {
  const { collegeId, colleges } = await collegeScope(['COLLEGE_ADMIN'], (await searchParams).college);
  if (!collegeId) return <EmptyState title="No college assigned" />;
  const supabase = await createClient();
  const { data } = await supabase.from('departments').select('id, name').eq('college_id', collegeId).order('name');
  const rows = data ?? [];
  return (
    <>
      <PageHeader title="Departments" action={<CollegeSwitcher colleges={colleges} current={collegeId} />} />
      <Card className="mb-6"><DepartmentForm collegeId={collegeId} /></Card>
      {rows.length === 0 ? <EmptyState icon="domain" title="No departments yet" /> : (
        <Table testId="departments-table"><thead><tr><Th>Department</Th><Th /></tr></thead>
          <tbody>{rows.map((d) => <tr key={d.id}><Td>{d.name}</Td><Td className="text-right"><DeleteButton id={d.id} kind="department" label={d.name} /></Td></tr>)}</tbody></Table>
      )}
    </>
  );
}
