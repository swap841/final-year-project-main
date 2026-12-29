/**
 * FILE: src/lib/legal.ts
 * PURPOSE: The three public legal pages — their keys, titles and the platform_settings key they live in.
 * TYPE: lib
 * CALLED BY: app/(public)/{about,terms,privacy}/page.tsx, app/(app)/super-admin/content/page.tsx,
 *            lib/actions/site-content.ts, lib/validators.ts
 * CALLS: none
 * EXPORTS: LEGAL_PAGES, LegalKey, LEGAL_TITLES, LegalPage, legalSettingKey(key)
 * CONTROL FLOW: pure constants — the text itself is stored in platform_settings under 'page_<key>'
 * SIZE: small
 */
export const LEGAL_PAGES = ['about', 'terms', 'privacy'] as const;
export type LegalKey = (typeof LEGAL_PAGES)[number];

export const LEGAL_TITLES: Record<LegalKey, string> = {
  about: 'About us',
  terms: 'Terms and conditions',
  privacy: 'Privacy policy',
};

export type LegalPage = { title: string; body: string };

export const legalSettingKey = (key: LegalKey): string => `page_${key}`;
