/**
 * FILE: src/app/(app)/super-admin/gateways/page.tsx
 * PURPOSE: SUPER_ADMIN — enable/disable the platform-default Razorpay gateway and set its display name; shows whether keys are configured.
 * TYPE: page
 * CALLED BY: sidebar nav (SUPER_ADMIN)
 * CALLS: lib/permissions → requireRole, lib/supabase/server (payment_gateways), lib/payments/razorpay → isConfigured, components/admin/AdminForms → GatewayForm
 * EXPORTS: default GatewaysPage
 * CONTROL FLOW: requireRole → load platform row → form → saveGateway
 * SIZE: small
 */
import { requireRole } from '@/lib/permissions';
import { createClient } from '@/lib/supabase/server';
import { razorpayAdapter } from '@/lib/payments/razorpay';
import { Card, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/ui/display';
import { GatewayForm } from '@/components/admin/AdminForms';
import type { PaymentGateway } from '@/types/database';

export default async function GatewaysPage() {
  await requireRole(['SUPER_ADMIN']);
  const supabase = await createClient();
  const { data } = await supabase.from('payment_gateways').select('*').is('college_id', null).eq('provider', 'RAZORPAY').maybeSingle();
  const row = data as PaymentGateway | null;
  const configured = razorpayAdapter.isConfigured();
  return (
    <>
      <PageHeader title="Payment gateways" description="Platform defaults. Colleges can additionally enable zero-fee manual UPI from their donations page." />
      <Card>
        <CardHeader title="Razorpay (UPI, cards, netbanking)" action={<Badge tone={configured ? 'verified' : 'warning'} data-testid="razorpay-key-status">{configured ? 'Keys configured' : 'Keys missing'}</Badge>}
          description={configured ? 'Shown to donors when enabled.' : 'Add RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET in the environment — until then it stays hidden from donors.'} />
        <GatewayForm provider="RAZORPAY" title="Razorpay" initial={{ isEnabled: row?.is_enabled ?? true, displayName: row?.display_name ?? 'UPI / Cards / Netbanking', vpa: '', payeeName: '' }} />
      </Card>
    </>
  );
}
