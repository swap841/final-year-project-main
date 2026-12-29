/**
 * FILE: src/app/api/fcm/register/route.ts
 * PURPOSE: Store / refresh the caller's FCM web-push token.
 * TYPE: api-route
 * CALLED BY: lib/fcm.ts → requestPermissionAndRegister
 * CALLS: lib/http, lib/rate-limit (20/min), lib/validators → fcmRegisterSchema, lib/permissions → requireUser, lib/supabase/server (fcm_tokens upsert, RLS own)
 * EXPORTS: POST(req)
 * CONTROL FLOW: origin → auth → rate limit → validate → upsert (user_id, token)
 * SIZE: small
 */
import { assertSameOrigin, handleError, json } from '@/lib/http';
import { LIMITS, rateLimit, tooManyRequests } from '@/lib/rate-limit';
import { fcmRegisterSchema } from '@/lib/validators';
import { requireUser } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const s = await requireUser();
    const rl = await rateLimit(`fcm:${s.userId}`, LIMITS.fcm.limit, LIMITS.fcm.windowMs, { durable: true });
    if (!rl.ok) return tooManyRequests(rl.retryAfter);
    const v = fcmRegisterSchema.parse(await req.json());
    const supabase = await createClient();
    const { error } = await supabase.from('fcm_tokens').upsert({ user_id: s.userId, token: v.token, device_info: v.deviceInfo ?? null, updated_at: new Date().toISOString() });
    if (error) throw error;
    return json({ ok: true });
  } catch (err) {
    return handleError(err);
  }
}
