/**
 * FILE: tests/unit/user-scope.test.ts
 * PURPOSE: Unit tests for src/lib/user-scope.ts — "may this admin delete that user?" (Phase 2, AUD-02).
 * TYPE: unit-test
 * CALLED BY: npm run test:unit (node:test)
 * CALLS: node:test, node:assert/strict, src/lib/user-scope
 * EXPORTS: none
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rolesInScope } from '@/lib/user-scope';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const UNI = '33333333-3333-4333-8333-333333333333';

const studentIn = (college: string) => ({ role: 'STUDENT', college_id: college, institution_id: null });

test('a college admin may delete a user whose every role is in that college', () => {
  assert.equal(rolesInScope([studentIn(A)], { collegeIds: [A], universityIds: [] }), true);
});

test('a user with a role in another college is out of scope (the AUD-02 fix)', () => {
  assert.equal(rolesInScope([studentIn(A), studentIn(B)], { collegeIds: [A], universityIds: [] }), false);
});

test('a university admin covers the colleges of their university', () => {
  const role = { role: 'STUDENT', college_id: A, institution_id: UNI };
  assert.equal(rolesInScope([role], { collegeIds: [], universityIds: [UNI] }), true);
  assert.equal(rolesInScope([role], { collegeIds: [], universityIds: [] }), false);
});

test('a university-admin role (institution only) is covered only by that university', () => {
  const univAdmin = { role: 'UNIV_ADMIN', college_id: null, institution_id: UNI };
  assert.equal(rolesInScope([univAdmin], { collegeIds: [], universityIds: [UNI] }), true);
  assert.equal(rolesInScope([univAdmin], { collegeIds: [A], universityIds: [] }), false);
});

test('a SUPER_ADMIN target is never in scope for a non-super admin', () => {
  const root = { role: 'SUPER_ADMIN', college_id: A, institution_id: null };
  assert.equal(rolesInScope([root], { collegeIds: [A], universityIds: [UNI] }), false);
});

test('no roles at all is not in scope', () => {
  assert.equal(rolesInScope([], { collegeIds: [A], universityIds: [UNI] }), false);
});
