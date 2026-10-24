/**
 * FILE: src/app/(app)/super-admin/universities/page.tsx
 * PURPOSE: SUPER_ADMIN — list, add and edit universities (with live college counts).
 * TYPE: page
 * CALLED BY: sidebar nav (SUPER_ADMIN)
 * CALLS: lib/permissions → requireRole, lib/supabase/server (institutions, RLS), components/admin/AdminForms (InstitutionForm, DeleteButton)
 * EXPORTS: default UniversitiesPage
 * CONTROL FLOW: requireRole → paged universities → table; ?edit=<id> pre-fills InstitutionForm for editing; DeleteButton removes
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

export default async function UniversitiesPage({ searchParams }: { searchParams: Promise<{ page?: string; edit?: string }> }) {
  await requireRole(['SUPER_ADMIN']);
  const { page, from, to } = pageRange((await searchParams).page);
  const editId = ((await searchParams).edit || null) as string | null;
  const supabase = await createClient();
  const { data, count } = await supabase.from('institutions').select('id, name, city, state, created_at, colleges:institutions(count)', { count: 'exact' })
    .eq('type', 'UNIVERSITY').order('name').range(from, to);
  const rows = (data ?? []) as { id: string; name: string; city: string | null; state: string | null; created_at: string; colleges: { count: number }[] }[];
  const row = rows.find((r) => r.id === editId);
  const base = `?page=${page ?? 1}`;
  return (
    <>
      <PageHeader title="Universities" description="Add or edit the university. Colleges sit under it; staff join by invite link they must accept." />
      <Card className="mb-6"><InstitutionForm kind="University" initial={row ? { id: row.id, name: row.name, city: row.city, state: row.state } : undefined} /></Card>
      {editId && <Link href={`${base}`} className="mb-3 inline-block rounded-xl border border-outline-variant bg-surface-container-low px-3 py-1 text-label-sm text-on-surface hover:bg-surface-container-lowest">Cancel edit</Link>}
      {rows.length === 0 ? <EmptyState icon="account_balance" title="No universities yet" description="Add the first university above." /> : (
        <Table testId="universities-table">
          <thead><tr><Th>Name</Th><Th>Location</Th><Th>Colleges</Th><Th>Added</Th><Th /></tr></thead>
          <tbody>{rows.map((u) => (
            <tr key={u.id}><Td className="font-medium">{u.name}</Td><Td>{[u.city, u.state].filter(Boolean).join(', ') || '—'}</Td><Td>{u.colleges[0]?.count ?? 0}</Td><Td>{formatDate(u.created_at)}</Td>
              <Td className="text-right"><Link href={`${base}&edit=${u.id}`} className="text-sm text-outline hover:text-secondary" data-testid={`edit-university-${u.id}`}>Edit</Link>{' '}<DeleteButton id={u.id} kind="institution" label={u.name} /></Td></tr>
          ))}</tbody>
        </Table>
      )}
      <Pagination page={page} total={count ?? 0} basePath="/super-admin/universities" />
    </>
  );
}
