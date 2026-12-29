/**
 * FILE: tests/unit/feed-cursor.test.ts
 * PURPOSE: Unit tests for src/lib/feed-cursor.ts — the ?before=<created_at>_<id> feed cursor (Phase 3).
 * TYPE: unit-test
 * CALLED BY: npm run test:unit (node:test)
 * CALLS: node:test, node:assert/strict, src/lib/feed-cursor
 * EXPORTS: none
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { feedCursorFilter, feedCursorFor, parseFeedCursor } from '@/lib/feed-cursor';

const AT = '2026-12-29T04:44:20.123456+00:00';
const ID = '11111111-1111-4111-8111-111111111111';

test('parseFeedCursor reads <created_at>_<id>', () => {
  assert.deepEqual(parseFeedCursor(`${AT}_${ID}`), { at: AT, id: ID });
});

test('parseFeedCursor returns null for a missing or malformed cursor', () => {
  assert.equal(parseFeedCursor(undefined), null);
  assert.equal(parseFeedCursor(''), null);
  assert.equal(parseFeedCursor('no-underscore'), null);
  assert.equal(parseFeedCursor(`not-a-date_${ID}`), null);
  assert.equal(parseFeedCursor(`${AT}_not-a-uuid`), null);
});

test('feedCursorFor builds the next cursor from the last post', () => {
  assert.equal(feedCursorFor({ created_at: AT, id: ID }), `${AT}_${ID}`);
  assert.equal(feedCursorFor(undefined), null);
});

test('feedCursorFor → parseFeedCursor round-trips', () => {
  const next = feedCursorFor({ created_at: AT, id: ID }) as string;
  assert.deepEqual(parseFeedCursor(next), { at: AT, id: ID });
});

test('feedCursorFilter selects everything older, breaking ties by id', () => {
  assert.equal(feedCursorFilter({ at: AT, id: ID }), `created_at.lt.${AT},and(created_at.eq.${AT},id.lt.${ID})`);
});
