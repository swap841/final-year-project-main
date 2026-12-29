/**
 * FILE: tests/unit/csp.test.ts
 * PURPOSE: Unit tests for src/lib/csp.ts — the nonce CSP and the nonce-less variant.
 * TYPE: unit-test
 * CALLED BY: npm run test:unit (node:test)
 * CALLS: node:test, node:assert/strict, src/lib/csp
 * EXPORTS: none
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCsp } from '@/lib/csp';

test('buildCsp with a nonce: strict-dynamic + the nonce, and the hard limits', () => {
  const csp = buildCsp('n0nce123');
  assert.ok(csp.includes("'nonce-n0nce123'"));
  assert.ok(csp.includes("'strict-dynamic'"));
  assert.ok(csp.includes("frame-ancestors 'none'"));
  assert.ok(csp.includes("object-src 'none'"));
  assert.ok(csp.includes("default-src 'self'"));
});

test('buildCsp without a nonce (the opt-in public-page variant) allows inline scripts and no nonce', () => {
  const csp = buildCsp(null);
  assert.ok(!csp.includes('nonce-'));
  assert.ok(csp.includes("script-src 'self' 'unsafe-inline'"));
  assert.ok(!csp.includes("'strict-dynamic'"));
  assert.ok(csp.includes("frame-ancestors 'none'"));
});
