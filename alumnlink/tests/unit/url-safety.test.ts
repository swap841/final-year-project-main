/**
 * FILE: tests/unit/url-safety.test.ts
 * PURPOSE: Unit tests for src/lib/url-safety.ts — only http(s) links, no private hosts, no credentials.
 * TYPE: unit-test
 * CALLED BY: npm run test:unit (node:test)
 * CALLS: node:test, node:assert/strict, src/lib/url-safety
 * EXPORTS: none
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPrivateHost, safeUrl } from '@/lib/url-safety';

test('safeUrl accepts a normal https link', () => {
  assert.equal(safeUrl('https://example.com/jobs/1'), 'https://example.com/jobs/1');
  assert.equal(safeUrl('http://example.com'), 'http://example.com/');
});

test('safeUrl rejects javascript: and data: links', () => {
  assert.equal(safeUrl('javascript:alert(1)'), null);
  assert.equal(safeUrl('data:text/html,<b>x</b>'), null);
});

test('safeUrl rejects credentials in the URL', () => {
  assert.equal(safeUrl('https://user:pass@example.com/'), null);
});

test('safeUrl rejects private and local hosts (SSRF)', () => {
  assert.equal(safeUrl('http://localhost:3000/'), null);
  assert.equal(safeUrl('http://127.0.0.1/'), null);
  assert.equal(safeUrl('http://192.168.1.5/'), null);
  assert.equal(safeUrl('http://10.0.0.1/'), null);
  assert.equal(safeUrl('http://169.254.169.254/latest'), null);
});

test('safeUrl rejects empty input and an over-long URL', () => {
  assert.equal(safeUrl(''), null);
  assert.equal(safeUrl(null), null);
  assert.equal(safeUrl(undefined), null);
  assert.equal(safeUrl('https://example.com/' + 'a'.repeat(2100)), null);
});

test('isPrivateHost knows private ranges and public ones', () => {
  assert.equal(isPrivateHost('example.com'), false);
  assert.equal(isPrivateHost('127.0.0.1'), true);
  assert.equal(isPrivateHost('172.20.1.1'), true);
  assert.equal(isPrivateHost('172.32.1.1'), false);
  assert.equal(isPrivateHost('::1'), true);
  assert.equal(isPrivateHost('fc00::1'), true);
});
