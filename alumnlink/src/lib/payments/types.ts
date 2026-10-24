/**
 * FILE: src/lib/payments/types.ts
 * PURPOSE: Common adapter interface every payment gateway implements.
 * TYPE: type
 * CALLED BY: lib/payments/razorpay.ts, manual-upi.ts, index.ts
 * CALLS: types/database
 * EXPORTS: PaymentProviderAdapter, WebhookResult, CreateOrderInput, EnabledProvider
 * CONTROL FLOW: compile-time only
 * SIZE: small
 */
import type { PaymentProvider } from '@/types/database';

export type CreateOrderInput = {
  amountPaise: number;
  donationId: string;
  donor: { name: string; email: string };
  returnUrl: string;
  gatewayConfig: { vpa?: string; payee_name?: string } | null;
};

export type WebhookResult = { eventId: string; orderId: string; paymentId: string | null; status: 'PAID' | 'FAILED' | 'IGNORED' };

export interface PaymentProviderAdapter {
  id: PaymentProvider;
  label: string;
  isConfigured(): boolean;
  createOrder(input: CreateOrderInput): Promise<{ providerOrderId: string; checkoutPayload: Record<string, unknown> }>;
  verifyClientPayment?(p: { orderId: string; paymentId: string; signature: string }): boolean;
  verifyWebhook(rawBody: string, headers: Headers): WebhookResult;
}

export type EnabledProvider = { provider: PaymentProvider; displayName: string };
