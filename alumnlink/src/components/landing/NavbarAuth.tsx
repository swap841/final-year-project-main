'use client';
/**
 * FILE: src/components/landing/NavbarAuth.tsx
 * PURPOSE: The right-hand button of the public navbar — "Sign in" for a visitor, "Go to dashboard" for a
 *          signed-in user. The Supabase session cookie is readable in the browser, so the check is local
 *          (no server call, no change to the public-page speed work).
 * TYPE: component
 * CALLED BY: components/landing/Navbar.tsx
 * CALLS: lib/supabase/client → auth.getSession(), components/ui/button → buttonVariants
 * EXPORTS: NavbarAuth
 * CONTROL FLOW: mount → getSession() → a session exists ? "Go to dashboard" (/dashboard) : "Sign in" (/login)
 * SIZE: small
 */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { buttonVariants } from '@/components/ui/button';

export function NavbarAuth() {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let alive = true;
    createClient()
      .auth.getSession()
      .then(({ data }) => {
        if (alive) setSignedIn(Boolean(data.session));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (signedIn) {
    return (
      <Link href="/dashboard" className={buttonVariants({ size: 'sm' })} data-testid="navbar-dashboard-btn">Go to dashboard</Link>
    );
  }
  return (
    <Link href="/login" className={buttonVariants({ size: 'sm' })} data-testid="navbar-signin-btn">Sign in</Link>
  );
}
