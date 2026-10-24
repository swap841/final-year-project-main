/**
 * FILE: src/app/api/invites/accept/route.ts
 * PURPOSE: Accept an invite for an already-registered user (new users get it automatically via DB trigger).
 * TYPE: api-route
 * CALLED BY: components/invites/AcceptInviteButton.tsx → fetch POST
 * CALLS: lib/http, lib/validators → tokenSchema, lib/permissions → requireUser, lib/supabase/admin (invites, rpc accept_invite_for), lib/constants → ROLE_HOME
 * EXPORTS: POST(req)
 * CONTROL FLOW: 1. origin + auth → 2. find invite by token → 3. must be PENDING, unexpired, email == session email
 *               → 4. rpc accept_invite_for (inserts user_roles, marks ACCEPTED, audit) → {next}
 * SIZE: small
 */
import { assertSameOrigin, handleError, json } from '@/lib/http';
import { tokenSchema } from '@/lib/validators';
import { PermissionError, requireUser } from '@/lib/permissions';
import { createAdminClient } from '@/lib/supabase/admin';
import { ROLE_HOME } from '@/lib/constants';
import type { Invite } from '@/types/database';

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const me = await requireUser();
    const { token } = tokenSchema.parse(await req.json());
    const db = createAdminClient();
    const { data } = await db.from('invites').select('*').eq('token', token).maybeSingle();
    const invite = data as Invite | null;
    if (!invite || invite.status !== 'PENDING' || new Date(invite.expires_at) < new Date()) throw new PermissionError('This invite is no longer valid.', 410);
    if (invite.email.toLowerCase() !== me.email) throw new PermissionError(`This invite was sent to ${invite.email}. Sign in with that Google account.`);
    const { error } = await db.rpc('accept_invite_for', { p_user: me.userId, p_invite: invite.id });
    if (error) throw error;
    return json({ ok: true, next: ROLE_HOME[invite.role] });
  } catch (err) {
    return handleError(err);
  }
}
