/**
 * FILE: src/app/api/notifications/read/route.ts
 * PURPOSE: Mark notifications read (given ids, or all) for API clients / service worker.
 * TYPE: api-route
 * CALLED BY: external/mobile clients (the web UI marks rows read inside app/(app)/notifications/page.tsx)
 * CALLS: lib/http, lib/validators → notificationReadSchema, lib/permissions → requireUser, lib/supabase/server (RLS own)
 * EXPORTS: POST(req)
 * CONTROL FLOW: origin → auth → validate → update is_read
 * SIZE: small
 */
import { assertSameOrigin, handleError, json } from '@/lib/http';
import { notificationReadSchema } from '@/lib/validators';
import { requireUser } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const s = await requireUser();
    const v = notificationReadSchema.parse(await req.json());
    const supabase = await createClient();
    let q = supabase.from('notifications').update({ is_read: true }).eq('user_id', s.userId);
    if (v.ids?.length) q = q.in('id', v.ids);
    const { error } = await q;
    if (error) throw error;
    return json({ ok: true });
  } catch (err) {
    return handleError(err);
  }
}
