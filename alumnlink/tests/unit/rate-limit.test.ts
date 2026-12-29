/**
 * FILE: tests/unit/rate-limit.test.ts
 * PURPOSE: Unit tests for the in-memory rate-limit store (Phase 2): N hits allowed, the next refused,
 *          keys independent, durable:true falls back to memory when no Redis is configured.
 * TYPE: unit-test
 * CALLED BY: npm run test:unit (node:test)
 * CALLS: node:test, node:assert/strict, src/lib/rate-limit
 * EXPORTS: none
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rateLimit } from '@/lib/rate-limit';

let n = 0;
const freshKey = () => `unit-${Date.now()}-${++n}`;

test('allows N hits then refuses with a retryAfter', async () => {
  const key = freshKey();
  for (let i = 0; i < 3; i++) assert.equal((await rateLimit(key, 3, 60_000)).ok, true);
  const refused = await rateLimit(key, 3, 60_000);
  assert.equal(refused.ok, false);
  assert.ok(refused.retryAfter >= 1);
});

test('two keys do not share a bucket', async () => {
  const a = freshKey();
  const b = freshKey();
  assert.equal((await rateLimit(a, 1, 60_000)).ok, true);
  assert.equal((await rateLimit(a, 1, 60_000)).ok, false);
  assert.equal((await rateLimit(b, 1, 60_000)).ok, true);
});

test('durable:true with no Redis configured still uses the memory store', async () => {
  const key = freshKey();
  assert.equal((await rateLimit(key, 1, 60_000, { durable: true })).ok, true);
  assert.equal((await rateLimit(key, 1, 60_000, { durable: true })).ok, false);
});
