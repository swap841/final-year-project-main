/**
 * FILE: tests/unit/sanitize.test.ts
 * PURPOSE: Unit tests for src/lib/sanitize.ts — plain-text normalisation for user content.
 * TYPE: unit-test
 * CALLED BY: npm run test:unit (node:test)
 * CALLS: node:test, node:assert/strict, src/lib/sanitize
 * EXPORTS: none
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeText } from '@/lib/sanitize';

test('sanitizeText trims and clamps to the maximum length', () => {
  assert.equal(sanitizeText('  hello  ', 100), 'hello');
  assert.equal(sanitizeText('abcdef', 3), 'abc');
});

test('sanitizeText removes control and zero-width characters', () => {
  assert.equal(sanitizeText('a\u0000b', 100), 'ab');
  assert.equal(sanitizeText('a\u200Bb', 100), 'ab');
});

test('sanitizeText normalises to NFC', () => {
  assert.equal(sanitizeText('e\u0301', 100), '\u00e9');
});
