/**
 * FILE: src/app/(app)/super-admin/content/page.tsx
 * PURPOSE: SUPER_ADMIN — edit the public legal pages: About us, Terms and conditions, Privacy policy.
 * TYPE: page
 * CALLED BY: sidebar nav (SUPER_ADMIN → Site content)
 * CALLS: lib/permissions → requireRole, lib/supabase/admin (platform_settings 'page_*'), components/admin/LegalPageForm, lib/legal
 * EXPORTS: default SiteContentPage
 * CONTROL FLOW: requireRole → load the three platform_settings rows → one LegalPageForm per page → saveLegalPage
 * SIZE: small
 */
import { requireRole } from '@/lib/permissions';
import { createAdminClient } from '@/lib/supabase/admin';
import { PageHeader } from '@/components/ui/display';
import { LegalPageForm } from '@/components/admin/LegalPageForm';
import { LEGAL_PAGES, LEGAL_TITLES, legalSettingKey, type LegalPage } from '@/lib/legal';

export default async function SiteContentPage() {
  await requireRole(['SUPER_ADMIN']);
  const db = createAdminClient();
  const { data } = await db.from('platform_settings').select('key, value').in('key', LEGAL_PAGES.map(legalSettingKey));
  const rows = new Map((data ?? []).map((r) => [r.key, r.value as Partial<LegalPage>]));

  return (
    <>
      <PageHeader title="Site content" description="About us, Terms and conditions and Privacy policy — edit them here; the public pages update on save." />
      <div className="space-y-6">
        {LEGAL_PAGES.map((key) => {
          const row = rows.get(legalSettingKey(key));
          return (
            <LegalPageForm key={key} pageKey={key} label={LEGAL_TITLES[key]}
              initial={{ title: typeof row?.title === 'string' && row.title ? row.title : LEGAL_TITLES[key], body: typeof row?.body === 'string' ? row.body : '' }} />
          );
        })}
      </div>
    </>
  );
}
