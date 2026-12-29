import 'server-only';
/**
 * FILE: src/lib/action.ts
 * PURPOSE: Uniform result wrapper for server actions so client forms get {ok,error} instead of thrown errors.
 * TYPE: lib
 * CALLED BY: lib/actions/*
 * CALLS: zod → ZodError, lib/permissions → PermissionError
 * EXPORTS: ActionResult<T>, safeAction(fn)
 * CONTROL FLOW: 1. run fn → 2. success → {ok:true,data} → 3. failure → {ok:false,error:message}
 * SIZE: small
 */
import { ZodError } from 'zod';
import { PermissionError } from '@/lib/permissions';
import type { ActionResult } from '@/types';

export async function safeAction<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (err) {
    if (err instanceof ZodError) return { ok: false, error: err.issues[0]?.message ?? 'Invalid input' };
    if (err instanceof PermissionError) return { ok: false, error: err.message };
    if (err instanceof Error && err.message.startsWith('USER:')) return { ok: false, error: err.message.slice(5) };
    console.error('[action]', err instanceof Error ? err.message : JSON.stringify(err));
    return { ok: false, error: 'Something went wrong. Please try again.' };
  }
}

export function userError(message: string): Error {
  return new Error(`USER:${message}`);
}
