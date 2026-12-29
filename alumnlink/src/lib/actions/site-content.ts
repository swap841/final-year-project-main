'use server';
/**
 * FILE: src/lib/actions/site-content.ts
 * PURPOSE: SUPER_ADMIN — edit the public legal pages (About us, Terms and conditions, Privacy policy).
 *          They are stored in platform_settings under 'page_<key>' as { title, body }.
 * TYPE: server-action
 * CALLED BY: components/admin/LegalPageForm.tsx → saveLegalPage
 * CALLS: lib/validators → legalPageSchema, lib/permissions → requireRole, lib/supabase/admin (platform_settings upsert), lib/audit
 * EXPORTS: saveLegalPage(input)
 * CONTROL FLOW: validate → requireRole(SUPER_ADMIN) → upsert platform_settings → audit → revalidate the public page
 * SIZE: small
 */
import { revalidatePath } from 'next/cache';
import { safeAction, userError } from '@/lib/action';
import { requireRole } from '@/lib/permissions';
import { createAdminClient } from '@/lib/supabase/admin';
import { legalPageSchema } from '@/lib/validators';
import { legalSettingKey } from '@/lib/legal';
import { audit } from '@/lib/audit';

export async function saveLegalPage(input: unknown) {
  return safeAction(async () => {
    const v = legalPageSchema.parse(input);
    const s = await requireRole(['SUPER_ADMIN']);

    const { error } = await createAdminClient().from('platform_settings').upsert(
      { key: legalSettingKey(v.key), value: { title: v.title, body: v.body }, updated_by: s.userId, updated_at: new Date().toISOString() },
      { onConflict: 'key' },
    );
    if (error) {
      // Show the real database message to the super admin (this page is admin-only) and log the code.
      console.error('[site-content] upsert', error.code, error.message, error.details, error.hint);
      throw userError(`Could not save the page: ${error.message}`);
    }

    await audit(s.userId, 'settings.legal_page', 'platform_settings', null, { key: v.key });
    revalidatePath(`/${v.key}`);
    revalidatePath('/super-admin/content');
    return true;
  });
}
