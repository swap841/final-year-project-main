/**
 * FILE: src/app/(public)/terms/page.tsx
 * PURPOSE: Public "Terms and conditions" page — the text is edited by a super admin in /super-admin/content.
 * TYPE: page
 * CALLED BY: footer link, /terms
 * CALLS: lib/supabase/queries/legal → getLegalPage('terms'), components/legal/LegalPageView
 * EXPORTS: default TermsPage, metadata
 * CONTROL FLOW: cached platform_settings read (60 s) → LegalPageView (or "not published yet")
 * SIZE: small
 */
import type { Metadata } from 'next';
import { getLegalPage } from '@/lib/supabase/queries/legal';
import { LegalPageView } from '@/components/legal/LegalPageView';
import { LEGAL_TITLES } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'Terms and conditions',
  description: 'The rules for using AlumnLink.',
  alternates: { canonical: '/terms' },
};

export default async function TermsPage() {
  const page = await getLegalPage('terms');
  return <LegalPageView page={page} fallbackTitle={LEGAL_TITLES.terms} />;
}
