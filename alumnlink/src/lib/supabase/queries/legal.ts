/**
 * FILE: src/lib/supabase/queries/legal.ts
 * PURPOSE: Read one public legal page (About us / Terms / Privacy policy) from platform_settings, cached 60 s.
 * TYPE: lib
 * CALLED BY: app/(public)/{about,terms,privacy}/page.tsx
 * CALLS: lib/supabase/admin (service role — platform_settings is super-admin only under RLS), lib/legal
 * EXPORTS: getLegalPage(key): Promise<LegalPage | null>
 * CONTROL FLOW: unstable_cache 60 s → platform_settings 'page_<key>' → { title, body } or null (not written yet)
 * SIZE: small
 */
import { unstable_cache } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { LEGAL_TITLES, legalSettingKey, type LegalKey, type LegalPage } from '@/lib/legal';

async function fetchLegalPage(key: LegalKey): Promise<LegalPage | null> {
  try {
    const { data } = await createAdminClient().from('platform_settings').select('value').eq('key', legalSettingKey(key)).maybeSingle();
    const v = data?.value as Partial<LegalPage> | undefined;
    if (!v?.body) return null;
    return { title: typeof v.title === 'string' && v.title.trim() ? v.title : LEGAL_TITLES[key], body: v.body };
  } catch {
    return null;
  }
}

const cached: Record<LegalKey, () => Promise<LegalPage | null>> = {
  about: unstable_cache(() => fetchLegalPage('about'), ['legal_page_about'], { revalidate: 60 }),
  terms: unstable_cache(() => fetchLegalPage('terms'), ['legal_page_terms'], { revalidate: 60 }),
  privacy: unstable_cache(() => fetchLegalPage('privacy'), ['legal_page_privacy'], { revalidate: 60 }),
};

export function getLegalPage(key: LegalKey): Promise<LegalPage | null> {
  return cached[key]();
}
