/**
 * FILE: tests/unit/validators.test.ts
 * PURPOSE: Unit tests for src/lib/validators.ts — the zod schemas every server action and API route uses.
 * TYPE: unit-test
 * CALLED BY: npm run test:unit (node:test)
 * CALLS: node:test, node:assert/strict, src/lib/validators
 * EXPORTS: none
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inviteCreateSchema, jobSchema, legalPageSchema, messageSchema, postSchema, verificationSchema } from '@/lib/validators';

const COLLEGE = '11111111-1111-4111-8111-111111111111';
const ID_CARD = '11111111-1111-4111-8111-111111111111/22222222-2222-4222-8222-222222222222.jpg';

const verification = {
  fullName: 'Asha Rao',
  enrollmentNo: '22CS01',
  admissionYear: '2022',
  gradYear: '2026',
  phone: '9876543210',
  idCardPath: ID_CARD,
};

test('verificationSchema parses a valid request and coerces the years to numbers', () => {
  const v = verificationSchema.parse(verification);
  assert.equal(v.admissionYear, 2022);
  assert.equal(v.gradYear, 2026);
});

test('verificationSchema rejects a graduation year before the admission year', () => {
  assert.throws(() => verificationSchema.parse({ ...verification, gradYear: '2020' }));
});

test('verificationSchema rejects a bad phone number and an unknown key', () => {
  assert.throws(() => verificationSchema.parse({ ...verification, phone: '12345' }));
  assert.throws(() => verificationSchema.parse({ ...verification, extra: 'x' }));
});

test('jobSchema rejects a javascript: apply link but accepts an https one', () => {
  const job = { collegeId: COLLEGE, title: 'Developer', company: 'Acme', description: 'A description long enough to pass.' };
  assert.throws(() => jobSchema.parse({ ...job, applyUrl: 'javascript:alert(1)' }));
  assert.equal(jobSchema.parse({ ...job, applyUrl: 'https://example.com/apply' }).applyUrl, 'https://example.com/apply');
  assert.throws(() => jobSchema.parse({ ...job, description: 'too short' }));
});

test('postSchema needs a body or an image', () => {
  assert.throws(() => postSchema.parse({ collegeId: COLLEGE, body: '' }));
  assert.equal(postSchema.parse({ collegeId: COLLEGE, body: 'hello' }).body, 'hello');
});

test('messageSchema trims the body', () => {
  assert.equal(messageSchema.parse({ conversationId: COLLEGE, body: '  hi  ' }).body, 'hi');
  assert.throws(() => messageSchema.parse({ conversationId: COLLEGE, body: '   ' }));
});

test('inviteCreateSchema lower-cases the email and rejects a bad role', () => {
  assert.equal(inviteCreateSchema.parse({ email: 'A@Example.com', role: 'TPO', collegeId: COLLEGE }).email, 'a@example.com');
  assert.throws(() => inviteCreateSchema.parse({ email: 'a@example.com', role: 'ROOT' }));
});

test('legalPageSchema accepts the three page keys and rejects anything else', () => {
  assert.equal(legalPageSchema.parse({ key: 'about', title: 'About us', body: 'Hello' }).key, 'about');
  assert.equal(legalPageSchema.parse({ key: 'privacy', title: 'Privacy policy', body: '' }).body, '');
  assert.throws(() => legalPageSchema.parse({ key: 'home', title: 'Home', body: 'x' }));
  assert.throws(() => legalPageSchema.parse({ key: 'terms', title: 'Terms', body: 'x', extra: 1 }));
});
