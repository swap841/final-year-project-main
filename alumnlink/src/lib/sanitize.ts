/**
 * FILE: src/lib/sanitize.ts
 * PURPOSE: Plain-text normalisation for user content — NFC, strip control/zero-width chars, trim, clamp length.
 * TYPE: lib
 * CALLED BY: lib/validators.ts (cleanText transform), components/messaging/MessageComposer.tsx
 * CALLS: none
 * EXPORTS: sanitizeText(input, max): string
 * CONTROL FLOW: 1. normalize NFC → 2. regex strip → 3. trim → 4. slice to max
 * SIZE: small
 */
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/g;
const ZERO_WIDTH = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g;

export function sanitizeText(input: string, max: number): string {
  return input.normalize('NFC').replace(CONTROL, '').replace(ZERO_WIDTH, '').trim().slice(0, max);
}
