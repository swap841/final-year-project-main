/**
 * FILE: src/app/(public)/privacy/page.tsx
 * PURPOSE: Public "Privacy policy" page — the text is edited by a super admin in /super-admin/content.
 * TYPE: page
 * CALLED BY: footer link, /privacy
 * CALLS: lib/supabase/queries/legal → getLegalPage('privacy'), components/legal/LegalPageView
 * EXPORTS: default PrivacyPage, metadata
 * CONTROL FLOW: cached platform_settings read (60 s) → LegalPageView (or "not published yet")
 * SIZE: small
 */
import type { Metadata } from 'next';
import { getLegalPage } from '@/lib/supabase/queries/legal';
import { LegalPageView } from '@/components/legal/LegalPageView';
import { LEGAL_TITLES } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'Privacy policy',
  description: 'What data AlumnLink stores and why.',
  alternates: { canonical: '/privacy' },
};

export default async function PrivacyPage() {
  const page = await getLegalPage('privacy');
  return <LegalPageView page={page} fallbackTitle={LEGAL_TITLES.privacy} />;
}
