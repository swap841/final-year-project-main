/**
 * FILE: src/types/index.ts
 * PURPOSE: App-level shared types not tied to a single table.
 * TYPE: type
 * CALLED BY: lib/action.ts, lib/actions/*, client form components
 * CALLS: none
 * EXPORTS: ActionResult<T>
 * CONTROL FLOW: compile-time only
 * SIZE: small
 */
export type ActionResult<T = unknown> = { ok: true; data: T } | { ok: false; error: string };
