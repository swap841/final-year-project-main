/**
 * FILE: src/app/(public)/about/page.tsx
 * PURPOSE: Public "About us" page — the text is edited by a super admin in /super-admin/content.
 * TYPE: page
 * CALLED BY: footer link, /about
 * CALLS: lib/supabase/queries/legal → getLegalPage('about'), components/legal/LegalPageView
 * EXPORTS: default AboutPage, metadata
 * CONTROL FLOW: cached platform_settings read (60 s) → LegalPageView (or "not published yet")
 * SIZE: small
 */
import type { Metadata } from 'next';
import { getLegalPage } from '@/lib/supabase/queries/legal';
import { LegalPageView } from '@/components/legal/LegalPageView';
import { LEGAL_TITLES } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'About us',
  description: 'What AlumnLink is and who it is for.',
  alternates: { canonical: '/about' },
};

export default async function AboutPage() {
  const page = await getLegalPage('about');
  return <LegalPageView page={page} fallbackTitle={LEGAL_TITLES.about} />;
}
