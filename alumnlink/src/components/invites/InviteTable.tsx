/**
 * FILE: src/components/invites/InviteTable.tsx
 * PURPOSE: Server-rendered list of invites visible to the caller (RLS-scoped) with revoke for pending ones.
 * TYPE: component
 * CALLED BY: super-admin/invite, university-admin/invite, college-admin/invite pages
 * CALLS: lib/supabase/server (invites select under RLS), components/invites/InviteActions → RevokeInviteButton
 * EXPORTS: InviteTable
 * CONTROL FLOW: query latest 50 invites for given roles → table
 * SIZE: small
 */
import { createClient } from '@/lib/supabase/server';
import { Table, Td, Th } from '@/components/ui/table';
import { StatusBadge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/display';
import { RevokeInviteButton } from '@/components/invites/InviteActions';
import { ROLE_LABELS } from '@/lib/constants';
import { formatDate } from '@/lib/utils';
import type { Invite, UserRole } from '@/types/database';

export async function InviteTable({ roles }: { roles: UserRole[] }) {
  const supabase = await createClient();
  const { data } = await supabase.from('invites').select('*').in('role', roles).order('created_at', { ascending: false }).limit(50);
  const rows = (data ?? []) as Invite[];
  if (rows.length === 0) return <EmptyState icon="mail" title="No invites yet" description="Invites you send will appear here." />;
  return (
    <Table testId="invite-table">
      <thead><tr><Th>Email</Th><Th>Role</Th><Th>Status</Th><Th>Expires</Th><Th /></tr></thead>
      <tbody>
        {rows.map((i) => {
          const expired = i.status === 'PENDING' && new Date(i.expires_at) < new Date();
          return (
            <tr key={i.id}>
              <Td>{i.email}</Td><Td>{ROLE_LABELS[i.role]}</Td><Td><StatusBadge status={expired ? 'EXPIRED' : i.status} /></Td>
              <Td>{formatDate(i.expires_at)}</Td><Td className="text-right">{i.status === 'PENDING' && !expired && <RevokeInviteButton inviteId={i.id} />}</Td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}
