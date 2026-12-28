/**
 * FILE: src/lib/timeout.ts
 * PURPOSE: Reject a promise that takes too long, so a hung DB / SMTP / FCM / Razorpay call cannot hold a request open (AL-10).
 * TYPE: lib
 * CALLED BY: app/api/health/route.ts, lib/mailer.ts, lib/fcm-admin.ts, lib/payments/razorpay.ts
 * CALLS: none
 * EXPORTS: withTimeout(promise, ms, label), TimeoutError
 * CONTROL FLOW: 1. start timer → 2. race the promise → 3. reject with TimeoutError on timeout, clear the timer
 * SIZE: small
 */
export class TimeoutError extends Error {
  constructor(label: string, ms: number) {
    super(`${label} timed out after ${ms} ms`);
    this.name = 'TimeoutError';
  }
}

export function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new TimeoutError(label, ms)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}
