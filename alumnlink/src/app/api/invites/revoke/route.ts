/**
 * FILE: src/app/api/invites/revoke/route.ts
 * PURPOSE: Revoke a pending invite (inviter, scope admin, or SUPER_ADMIN).
 * TYPE: api-route
 * CALLED BY: components/invites/RevokeInviteButton.tsx → fetch POST
 * CALLS: lib/http, lib/validators → inviteRevokeSchema, lib/permissions, lib/supabase/admin (invites), lib/audit
 * EXPORTS: POST(req)
 * CONTROL FLOW: 1. origin + auth → 2. load invite → 3. permission (inviter | COLLEGE_ADMIN of college | UNIV_ADMIN | SA) → 4. status REVOKED → 5. audit
 * SIZE: small
 */
import { assertSameOrigin, handleError, json } from '@/lib/http';
import { inviteRevokeSchema } from '@/lib/validators';
import { PermissionError, requireRole, requireUser } from '@/lib/permissions';
import { createAdminClient } from '@/lib/supabase/admin';
import { audit } from '@/lib/audit';

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const me = await requireUser();
    const { inviteId } = inviteRevokeSchema.parse(await req.json());
    const db = createAdminClient();
    const { data: inv } = await db.from('invites').select('id, invited_by, college_id, status').eq('id', inviteId).maybeSingle();
    if (!inv || inv.status !== 'PENDING') throw new PermissionError('Invite not found or already used.', 404);
    if (inv.invited_by !== me.userId) {
      await requireRole(inv.college_id ? ['COLLEGE_ADMIN', 'UNIV_ADMIN'] : ['SUPER_ADMIN'], { collegeId: inv.college_id });
    }
    const { error } = await db.from('invites').update({ status: 'REVOKED' }).eq('id', inviteId);
    if (error) throw error;
    await audit(me.userId, 'invite.revoked', 'invites', inviteId);
    return json({ ok: true });
  } catch (err) {
    return handleError(err);
  }
}
