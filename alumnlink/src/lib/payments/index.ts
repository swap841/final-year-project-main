import 'server-only';
/**
 * FILE: src/lib/payments/index.ts
 * PURPOSE: Adapter registry + per-college enabled gateways (env-configured adapters merged with payment_gateways rows).
 * TYPE: lib
 * CALLED BY: app/api/payments/create-order, verify, webhook/[provider]; app/(app)/donations/page.tsx
 * CALLS: lib/payments/razorpay, manual-upi, lib/supabase/admin (payment_gateways)
 * EXPORTS: getAdapter(id), getEnabledProviders(collegeId), getGatewayConfig(collegeId, provider)
 * CONTROL FLOW: 1. load platform (college_id null) + college rows → 2. college row overrides platform → 3. adapter.isConfigured() → 4. list
 * SIZE: small
 */
import { createAdminClient } from '@/lib/supabase/admin';
import { manualUpiAdapter } from '@/lib/payments/manual-upi';
import { razorpayAdapter } from '@/lib/payments/razorpay';
import type { EnabledProvider, PaymentProviderAdapter } from '@/lib/payments/types';
import type { PaymentGateway, PaymentProvider } from '@/types/database';

const ADAPTERS: Partial<Record<PaymentProvider, PaymentProviderAdapter>> = { RAZORPAY: razorpayAdapter, MANUAL_UPI: manualUpiAdapter };

export function getAdapter(id: string): PaymentProviderAdapter | null {
  return ADAPTERS[id.toUpperCase() as PaymentProvider] ?? null;
}

async function gatewayRows(collegeId: string): Promise<PaymentGateway[]> {
  const { data } = await createAdminClient().from('payment_gateways').select('*').or(`college_id.is.null,college_id.eq.${collegeId}`);
  return (data ?? []) as PaymentGateway[];
}

export async function getGatewayConfig(collegeId: string, provider: PaymentProvider): Promise<PaymentGateway | null> {
  const rows = await gatewayRows(collegeId);
  return rows.find((r) => r.college_id === collegeId && r.provider === provider) ?? rows.find((r) => r.college_id === null && r.provider === provider) ?? null;
}

export async function getEnabledProviders(collegeId: string): Promise<EnabledProvider[]> {
  const rows = await gatewayRows(collegeId);
  const out: EnabledProvider[] = [];
  for (const adapter of Object.values(ADAPTERS)) {
    if (!adapter || !adapter.isConfigured()) continue;
    const college = rows.find((r) => r.college_id === collegeId && r.provider === adapter.id);
    const platform = rows.find((r) => r.college_id === null && r.provider === adapter.id);
    if (adapter.id === 'MANUAL_UPI') {
      if (college?.is_enabled && college.config?.vpa) out.push({ provider: 'MANUAL_UPI', displayName: college.display_name || adapter.label });
      continue;
    }
    const enabled = college ? college.is_enabled : platform ? platform.is_enabled : true;
    if (enabled) out.push({ provider: adapter.id, displayName: college?.display_name || platform?.display_name || adapter.label });
  }
  return out;
}
