/**
 * FILE: src/app/api/invites/create/route.ts
 * PURPOSE: Create a staff invite (role-scoped), email the /invite/[token] link via SMTP, audit it.
 * TYPE: api-route
 * CALLED BY: components/invites/InviteForm.tsx → fetch POST
 * CALLS: lib/http (origin), lib/rate-limit (10/hour/user), lib/validators → inviteCreateSchema, lib/permissions → requireRole,
 *        lib/supabase/admin (institutions, departments, invites insert), lib/mailer → inviteEmail/sendMail, lib/audit
 * EXPORTS: POST(req)
 * CONTROL FLOW: 1. origin + auth + rate limit → 2. validate → 3. authorise by target role (SA→any, UA→COLLEGE_ADMIN/FACULTY/TPO in its colleges, CA→FACULTY/TPO)
 *               → 4. insert invite → 5. existing account? attach role now (accept_invite_for) → 6. email (best effort) → 7. audit → {link, emailed, attached}
 * SIZE: medium
 */
import { assertSameOrigin, handleError, json } from '@/lib/http';
import { LIMITS, rateLimit, tooManyRequests } from '@/lib/rate-limit';
import { inviteCreateSchema } from '@/lib/validators';
import { PermissionError, requireRole, requireUser } from '@/lib/permissions';
import { createAdminClient } from '@/lib/supabase/admin';
import { inviteEmail, isMailConfigured, sendMail } from '@/lib/mailer';
import { audit } from '@/lib/audit';
import { ROLE_LABELS } from '@/lib/constants';
import { resolveAppUrl } from '@/lib/env';
import type { UserRole } from '@/types/database';

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const me = await requireUser();
    const rl = await rateLimit(`invite:${me.userId}`, LIMITS.invites.limit, LIMITS.invites.windowMs, { durable: true });
    if (!rl.ok) return tooManyRequests(rl.retryAfter);
    const v = inviteCreateSchema.parse(await req.json());
    const db = createAdminClient();
    let row: { institution_id: string | null; college_id: string | null; department_id: string | null };
    let scope = '';

    if (v.role === 'UNIV_ADMIN') {
      await requireRole(['SUPER_ADMIN']);
      const { data: u } = await db.from('institutions').select('id, name, type').eq('id', v.institutionId ?? '').maybeSingle();
      if (!u || u.type !== 'UNIVERSITY') throw new PermissionError('Select a valid university.', 400);
      row = { institution_id: u.id, college_id: null, department_id: null };
      scope = u.name;
    } else {
      if (!v.collegeId) throw new PermissionError('Select a college.', 400);
      let allowed: UserRole[];
      if (v.role === 'COLLEGE_ADMIN') allowed = ['UNIV_ADMIN'];
      else if (v.role === 'FACULTY' || v.role === 'TPO') allowed = ['COLLEGE_ADMIN'];
      else allowed = ['COLLEGE_ADMIN', 'UNIV_ADMIN']; // STUDENT / ALUMNI
      await requireRole(allowed, { collegeId: v.collegeId });
      const { data: c } = await db.from('institutions').select('id, name, type, parent_institution_id').eq('id', v.collegeId).maybeSingle();
      if (!c || c.type !== 'COLLEGE') throw new PermissionError('Select a valid college.', 400);
      let dept: string | null = null;
      if (v.role === 'FACULTY') {
        const { data: d } = await db.from('departments').select('id').eq('id', v.departmentId ?? '').eq('college_id', c.id).maybeSingle();
        if (!d) throw new PermissionError('Faculty invites need a department of this college.', 400);
        dept = d.id;
      }
      row = { institution_id: c.parent_institution_id, college_id: c.id, department_id: dept };
      scope = c.name;
    }

    const { data: invite, error } = await db.from('invites').insert({ email: v.email, role: v.role, invited_by: me.userId, ...row }).select('id, token').single();
    if (error) throw error;
    const link = `${resolveAppUrl(req.headers)}/invite/${invite.token}`;
    const { data: existing } = await db.from('users').select('id').eq('email', v.email.toLowerCase()).maybeSingle();
    let attached = false;
    if (existing) {
      const { error: attachError } = await db.rpc('accept_invite_for', { p_user: existing.id, p_invite: invite.id });
      attached = !attachError;
    }
    let emailed = false;
    if (isMailConfigured()) {
      try {
        const { data: inviter } = await db.from('users').select('name').eq('id', me.userId).maybeSingle();
        await sendMail({ to: v.email, ...inviteEmail({ inviter: inviter?.name ?? 'An administrator', roleLabel: ROLE_LABELS[v.role], scope, link }) });
        emailed = true;
      } catch (err) {
        console.error('[invite-mail]', err instanceof Error ? err.message : 'failed');
      }
    }
    await audit(me.userId, 'invite.created', 'invites', invite.id, { role: v.role, scope });
    return json({ ok: true, link, emailed, attached });
  } catch (err) {
    return handleError(err);
  }
}
