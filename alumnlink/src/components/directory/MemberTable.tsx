/**
 * FILE: src/components/directory/MemberTable.tsx
 * PURPOSE: Staff list of students or alumni of a college with search/batch filters, pagination and CSV export.
 * TYPE: component
 * CALLED BY: app/(app)/faculty/students/page.tsx, app/(app)/faculty/alumni/page.tsx
 * CALLS: lib/scope → collegeScope, lib/supabase/server (students/alumni under RLS + users + departments embed), CsvButton
 * EXPORTS: MemberTable
 * CONTROL FLOW: scope → filtered range query → table → CSV of current page
 * SIZE: medium
 */
import Link from 'next/link';
import { collegeScope } from '@/lib/scope';
import { createClient } from '@/lib/supabase/server';
import { Avatar, EmptyState, PageHeader } from '@/components/ui/display';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Pagination, Table, Td, Th, pageRange } from '@/components/ui/table';
import { CsvButton } from '@/components/directory/CsvButton';

type Row = { user_id: string; batch_year?: number | null; grad_year?: number | null; enrollment_no?: string | null; company?: string | null; designation?: string | null;
  user: { name: string | null; email: string; photo_url: string | null } | null; department: { name: string } | null };

export async function MemberTable({ kind, sp }: { kind: 'students' | 'alumni'; sp: { q?: string; year?: string; page?: string; college?: string } }) {
  const { collegeId } = await collegeScope(['FACULTY', 'COLLEGE_ADMIN'], sp.college);
  if (!collegeId) return <EmptyState title="No college assigned" />;
  const { page, from, to } = pageRange(sp.page);
  const yearCol = kind === 'students' ? 'grad_year' : 'batch_year';
  const extra = kind === 'students' ? 'grad_year, enrollment_no' : 'batch_year, company, designation';
  const supabase = await createClient();
  let q = supabase.from(kind).select(`user_id, ${extra}, user:users!inner(name, email, photo_url), department:departments(name)`, { count: 'exact' }).eq('college_id', collegeId);
  if (sp.year && /^\d{4}$/.test(sp.year)) q = q.eq(yearCol, Number(sp.year));
  if (sp.q) q = q.ilike('user.name', `%${sp.q.replace(/[%_,()]/g, '').slice(0, 60)}%`);
  const { data, count } = await q.order(yearCol, { ascending: false }).range(from, to);
  const rows = (data ?? []) as unknown as Row[];
  const csv = rows.map((r) => ({ name: r.user?.name ?? '', email: r.user?.email ?? '', department: r.department?.name ?? '', year: r.grad_year ?? r.batch_year ?? null, ...(kind === 'alumni' ? { company: r.company ?? '', designation: r.designation ?? '' } : { enrollment: r.enrollment_no ?? '' }) }));
  return (
    <>
      <PageHeader title={kind === 'students' ? 'Students' : 'Alumni'} action={<CsvButton rows={csv} filename={`${kind}-page-${page}.csv`} />} />
      <form className="mb-4 flex flex-wrap gap-2" data-testid="member-filter-form">
        <Input name="q" defaultValue={sp.q} placeholder="Search by name" className="max-w-xs" aria-label="Search by name" data-testid="member-search-input" />
        <Input name="year" defaultValue={sp.year} placeholder={kind === 'students' ? 'Graduation year' : 'Batch year'} className="w-40" inputMode="numeric" aria-label="Year" data-testid="member-year-input" />
        <Button type="submit" variant="outline" data-testid="member-filter-btn">Filter</Button>
      </form>
      {rows.length === 0 ? <EmptyState icon="group" title="No members found" /> : (
        <Table testId={`${kind}-table`}><thead><tr><Th>Name</Th><Th>Department</Th><Th>Year</Th>{kind === 'alumni' ? <Th>Work</Th> : <Th>Enrollment</Th>}</tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.user_id}>
              <Td><Link href={`/profile/${r.user_id}`} className="flex items-center gap-3 hover:underline"><Avatar name={r.user?.name} src={r.user?.photo_url} size={32} />{r.user?.name ?? '—'}</Link></Td>
              <Td>{r.department?.name ?? '—'}</Td><Td>{r.grad_year ?? r.batch_year ?? '—'}</Td>
              <Td>{kind === 'alumni' ? [r.designation, r.company].filter(Boolean).join(' at ') || '—' : r.enrollment_no ?? '—'}</Td>
            </tr>
          ))}</tbody></Table>
      )}
      <Pagination page={page} total={count ?? 0} basePath={`/faculty/${kind}`} params={{ q: sp.q, year: sp.year }} />
    </>
  );
}
