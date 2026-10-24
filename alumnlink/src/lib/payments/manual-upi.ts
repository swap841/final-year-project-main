import 'server-only';
/**
 * FILE: src/lib/payments/manual-upi.ts
 * PURPOSE: Zero-fee "Manual UPI" adapter — shows the college UPI VPA + upi:// deep link; donor submits UTR; college admin confirms.
 * TYPE: lib
 * CALLED BY: lib/payments/index.ts → ADAPTERS
 * CALLS: none (no gateway)
 * EXPORTS: manualUpiAdapter
 * CONTROL FLOW: createOrder → upi://pay link payload → donor pays in UPI app → lib/actions/donations#submitUtr → /api/payments/manual-confirm
 * SIZE: small
 */
import type { PaymentProviderAdapter } from '@/lib/payments/types';

export const manualUpiAdapter: PaymentProviderAdapter = {
  id: 'MANUAL_UPI',
  label: 'Pay via any UPI app (manual confirmation)',
  isConfigured() {
    return true;
  },
  async createOrder({ amountPaise, donationId, gatewayConfig }) {
    const vpa = gatewayConfig?.vpa;
    if (!vpa) throw new Error('USER:This college has not set up a UPI ID yet.');
    const payee = gatewayConfig?.payee_name || 'College Alumni Fund';
    const ref = `AL${donationId.replace(/-/g, '').slice(0, 16).toUpperCase()}`;
    const params = new URLSearchParams({ pa: vpa, pn: payee, am: (amountPaise / 100).toFixed(2), cu: 'INR', tn: `AlumnLink donation ${ref}`, tr: ref });
    return { providerOrderId: ref, checkoutPayload: { vpa, payee, reference: ref, upiUrl: `upi://pay?${params.toString()}` } };
  },
  verifyWebhook() {
    throw new Error('Manual UPI has no webhook');
  },
};
