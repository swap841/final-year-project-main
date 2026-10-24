/**
 * FILE: src/app/auth/signout/route.ts
 * PURPOSE: Signs the user out (POST only, same-origin) and redirects home.
 * TYPE: api-route
 * CALLED BY: components/layout/TopBar.tsx sign-out form
 * CALLS: lib/supabase/server → auth.signOut, lib/http → assertSameOrigin
 * EXPORTS: POST(req)
 * CONTROL FLOW: 1. origin check → 2. signOut clears cookies → 3. 303 redirect to /
 * SIZE: small
 */
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { assertSameOrigin, handleError } from '@/lib/http';
import { resolveAppUrl } from '@/lib/env';

export async function POST(req: Request) {
  try {
    assertSameOrigin(req);
    const supabase = await createClient();
    await supabase.auth.signOut();
    return NextResponse.redirect(new URL('/', resolveAppUrl(req.headers)), { status: 303 });
  } catch (err) {
    return handleError(err);
  }
}
