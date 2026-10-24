/**
 * FILE: src/app/(app)/super-admin/stats/page.tsx
 * PURPOSE: SUPER_ADMIN — live platform stats (users per role, institutions, verifications, jobs, events, donations) + audit log viewer.
 * TYPE: page
 * CALLED BY: ROLE_HOME.SUPER_ADMIN, sidebar
 * CALLS: lib/permissions → requireRole, lib/scope → countOf, lib/supabase/admin (rpc donation_summary, audit_logs)
 * EXPORTS: default SuperAdminStatsPage
 * CONTROL FLOW: requireRole → parallel count(*) queries (no stored counters) → stat cards → paged audit table
 * SIZE: medium
 */
import { requireRole } from '@/lib/permissions';
import { countOf } from '@/lib/scope';
import { createAdminClient } from '@/lib/supabase/admin';
import { PageHeader, StatCard } from '@/components/ui/display';
import { Pagination, Table, Td, Th, pageRange } from '@/components/ui/table';
import { ROLE_LABELS } from '@/lib/constants';
import { formatDateTime, formatINR } from '@/lib/utils';
import type { AuditLog, UserRole } from '@/types/database';

const ROLES: UserRole[] = ['UNIV_ADMIN', 'COLLEGE_ADMIN', 'FACULTY', 'TPO', 'STUDENT', 'ALUMNI'];

export default async function SuperAdminStatsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireRole(['SUPER_ADMIN']);
  const { page, from, to } = pageRange((await searchParams).page);
  const db = createAdminClient();
  const [roleCounts, users, unis, colleges, pendingV, approvedV, jobs, events, donation, audit] = await Promise.all([
    Promise.all(ROLES.map((r) => countOf('user_roles', { role: r, is_active: true }))),
    countOf('users', {}), countOf('institutions', { type: 'UNIVERSITY' }), countOf('institutions', { type: 'COLLEGE' }),
    countOf('verification_requests', { status: 'PENDING' }), countOf('verification_requests', { status: 'APPROVED' }),
    countOf('jobs', { status: 'APPROVED' }), countOf('events', { status: 'APPROVED' }),
    db.rpc('donation_summary', { cid: null }),
    db.from('audit_logs').select('*, actor:users(name, email)', { count: 'exact' }).order('created_at', { ascending: false }).range(from, to),
  ]);
  const d = (donation.data ?? { paid_paise: 0, paid_count: 0 }) as { paid_paise: number; paid_count: number };
  const logs = (audit.data ?? []) as (AuditLog & { actor: { name: string | null; email: string } | null })[];
  return (
    <>
      <PageHeader title="Platform overview" description="All numbers are live counts." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Registered users" value={users} icon="group" testId="stat-users" />
        <StatCard label="Universities" value={unis} icon="account_balance" testId="stat-universities" />
        <StatCard label="Colleges" value={colleges} icon="school" testId="stat-colleges" />
        <StatCard label="Donations received" value={formatINR(d.paid_paise)} hint={`${d.paid_count} payments`} icon="volunteer_activism" testId="stat-donations" />
        <StatCard label="Pending verifications" value={pendingV} icon="hourglass_top" />
        <StatCard label="Verified members" value={approvedV} icon="verified_user" />
        <StatCard label="Live jobs" value={jobs} icon="work" />
        <StatCard label="Approved events" value={events} icon="event" />
      </div>
      <h2 className="mb-3 mt-8 text-headline-sm">Users by role</h2>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
        {ROLES.map((r, i) => <StatCard key={r} label={ROLE_LABELS[r]} value={roleCounts[i]} icon="badge" testId={`stat-role-${r.toLowerCase()}`} />)}
      </div>
      <h2 className="mb-3 mt-8 text-headline-sm">Audit log</h2>
      <Table testId="audit-table">
        <thead><tr><Th>When</Th><Th>Actor</Th><Th>Action</Th><Th>Entity</Th></tr></thead>
        <tbody>{logs.map((l) => (
          <tr key={l.id}><Td className="whitespace-nowrap">{formatDateTime(l.created_at)}</Td><Td>{l.actor?.name ?? l.actor?.email ?? 'System'}</Td><Td className="font-code text-body-sm">{l.action}</Td><Td>{l.entity}</Td></tr>
        ))}</tbody>
      </Table>
      <Pagination page={page} total={audit.count ?? 0} basePath="/super-admin/stats" />
    </>
  );
}
