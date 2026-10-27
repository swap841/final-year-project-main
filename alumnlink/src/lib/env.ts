/**
 * FILE: src/lib/env.ts
 * PURPOSE: Typed, lazily-validated access to environment variables so `next build` never fails on empty values.
 * TYPE: lib
 * CALLED BY: lib/supabase/* , lib/mailer.ts, lib/fcm-admin.ts, lib/firebase.ts, lib/payments/*, lib/http.ts, middleware
 * CALLS: zod
 * EXPORTS: publicEnv: NEXT_PUBLIC_* values; serverEnv(): parsed server vars; requireEnv(v,name): throws clear runtime error if empty
 * CONTROL FLOW: 1. module reads process.env literals → 2. serverEnv() parses once on first call → 3. requireEnv guards at use-site
 * SIZE: small
 */
import { z } from 'zod';

export const publicEnv = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
  razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? '',
  firebase: {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? '',
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? '',
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? '',
  },
  firebaseVapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY ?? '',
};

const serverSchema = z.object({
  APP_URL: z.string().default(''),
  SUPABASE_SERVICE_ROLE_KEY: z.string().default(''),
  FIREBASE_SERVICE_ACCOUNT_JSON: z.string().default(''),
  RAZORPAY_KEY_ID: z.string().default(''),
  RAZORPAY_KEY_SECRET: z.string().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().default(''),
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  SMTP_FROM: z.string().default('AlumnLink <no-reply@example.com>'),
});

/**
 * Absolute public base URL. Uses APP_URL (server-only) when configured; otherwise
 * derives it from the request's public host (x-forwarded-host / host) so a deploy
 * that forgets the env var still redirects to the real host instead of localhost.
 * NEXT_PUBLIC_APP_URL is still read as a fallback for existing deployments.
 *
 * A localhost value is ignored when the request itself came from a public host —
 * copying .env.local to Vercel used to send every post-login redirect to the
 * developer's machine on the first sign-in.
 */
export function resolveAppUrl(headers?: Headers): string {
  const configured = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL;
  const host = headers?.get('x-forwarded-host')?.split(',')[0]?.trim() || headers?.get('host');
  const proto = headers?.get('x-forwarded-proto')?.split(',')[0]?.trim() || 'https';
  const isLocal = (value: string) => /^(https?:\/\/)?(localhost|127\.0\.0\.1|\[::1\])(:\d+)?\/?$/i.test(value);
  if (configured && !(isLocal(configured) && host && !isLocal(host))) return configured.replace(/\/+$/, '');
  return host ? `${proto}://${host}` : 'http://localhost:3000';
}

export type ServerEnv = z.infer<typeof serverSchema>;
let cached: ServerEnv | null = null;

export function serverEnv(): ServerEnv {
  if (!cached) {
    const raw = Object.fromEntries(
      Object.keys(serverSchema.shape).map((k) => [k, process.env[k] === '' ? undefined : process.env[k]]),
    );
    cached = serverSchema.parse(raw);
  }
  return cached;
}

export function requireEnv(value: string, name: string): string {
  if (!value) throw new Error(`Missing environment variable ${name}. Add it to .env.local / Render env.`);
  return value;
}
