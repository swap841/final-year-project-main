/**
 * FILE: src/lib/csp.ts
 * PURPOSE: Content-Security-Policy with a per-request script nonce (AL-06) — replaces the static 'unsafe-inline' CSP.
 * TYPE: lib
 * CALLED BY: src/middleware.ts
 * CALLS: env → NEXT_PUBLIC_SUPABASE_URL
 * EXPORTS: buildCsp(nonce): string
 * CONTROL FLOW: middleware makes a nonce → buildCsp → request header (Next reads the nonce) + response header
 * SIZE: small
 * NOTE: script-src uses 'strict-dynamic' with the nonce, so Razorpay checkout.js and other scripts loaded by our
 *       own (nonced) bundle keep working. style-src keeps 'unsafe-inline' because components set style={{…}}.
 */
export function buildCsp(nonce: string): string {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://*.supabase.co';
  const supabaseWs = supabaseUrl.replace('https://', 'wss://');
  const isDev = process.env.NODE_ENV !== 'production';
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${isDev ? "'unsafe-eval'" : ''} https://checkout.razorpay.com https://sdk.cashfree.com https://js.stripe.com https://www.gstatic.com https://apis.google.com`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    `img-src 'self' data: blob: ${supabaseUrl} https://*.supabase.co https://lh3.googleusercontent.com`,
    `connect-src 'self' ${supabaseUrl} ${supabaseWs} https://*.supabase.co wss://*.supabase.co https://fcm.googleapis.com https://firebaseinstallations.googleapis.com https://fcmregistrations.googleapis.com https://api.razorpay.com https://lumberjack.razorpay.com https://*.cashfree.com https://api.stripe.com`,
    'frame-src https://api.razorpay.com https://checkout.razorpay.com https://*.cashfree.com https://secure.payu.in https://test.payu.in https://js.stripe.com https://checkout.stripe.com',
    "worker-src 'self' blob:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self' https://secure.payu.in https://test.payu.in https://checkout.stripe.com",
    "object-src 'none'",
  ].join('; ');
}
