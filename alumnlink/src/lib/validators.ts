/**
 * FILE: src/lib/validators.ts
 * PURPOSE: All zod schemas shared by forms (client) and server actions / API routes (server re-validation, .strict()).
 * TYPE: lib
 * CALLED BY: lib/actions/*, app/api/*, components/* forms (zodResolver)
 * CALLS: zod, lib/sanitize, lib/url-safety
 * EXPORTS: uuid, text(), institutionSchema, departmentSchema, inviteCreateSchema, onboardingSchema, verificationSchema,
 *          reviewSchema, profileSchema, privacySchema, messageSchema, jobSchema, eventSchema, createOrderSchema, manualConfirmSchema, fcmRegisterSchema, utrSchema,
 *          legalPageSchema
 * CONTROL FLOW: schema.parse(input) → transforms sanitise text → throws ZodError on invalid
 * SIZE: medium
 */
import { z } from 'zod';
import { sanitizeText } from '@/lib/sanitize';
import { safeUrl } from '@/lib/url-safety';
import { LEGAL_PAGES } from '@/lib/legal';

export const uuid = z.string().uuid();

export const text = (min: number, max: number) =>
  z.string().transform((s) => sanitizeText(s, max)).pipe(z.string().min(min, `Must be at least ${min} characters`).max(max));

const optionalText = (max: number) =>
  z.string().optional().transform((s) => (s ? sanitizeText(s, max) : '')).transform((s) => s || null);

const year = z.coerce.number().int().min(1950).max(2100);

export const institutionSchema = z
  .object({ name: text(2, 160), city: optionalText(80), state: optionalText(80), parentId: uuid.optional() })
  .strict();

export const departmentSchema = z.object({ collegeId: uuid, name: text(2, 120) }).strict();

export const inviteCreateSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    role: z.enum(['UNIV_ADMIN', 'COLLEGE_ADMIN', 'FACULTY', 'TPO', 'STUDENT', 'ALUMNI']),
    institutionId: uuid.optional(),
    collegeId: uuid.optional(),
    departmentId: uuid.optional(),
  })
  .strict();

export const tokenSchema = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) }).strict();
export const inviteRevokeSchema = z.object({ inviteId: uuid }).strict();

export const onboardingSchema = z
  .object({ role: z.enum(['STUDENT', 'ALUMNI']), collegeId: uuid, departmentId: uuid.optional() })
  .strict();

export const verificationSchema = z
  .object({
    fullName: text(2, 120),
    enrollmentNo: text(1, 40),
    admissionYear: year,
    gradYear: year,
    phone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number'),
    company: optionalText(120),
    designation: optionalText(120),
    idCardPath: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/),
  })
  .strict()
  .refine((v) => v.gradYear >= v.admissionYear, { message: 'Graduation year must be after admission year', path: ['gradYear'] });

export const reviewSchema = z
  .object({ requestId: uuid, decision: z.enum(['APPROVED', 'REJECTED', 'NEEDS_CORRECTION']), notes: optionalText(1000) })
  .strict();

export const profileSchema = z
  .object({
    name: text(2, 120),
    headline: optionalText(160),
    bio: optionalText(1500),
    phone: z.string().trim().regex(/^([6-9]\d{9})?$/, 'Enter a 10-digit Indian mobile number').optional(),
    company: optionalText(120),
    designation: optionalText(120),
    location: optionalText(120),
    skills: optionalText(400),
    photoPath: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/).optional(),
  })
  .strict();

export const privacySchema = z
  .object({ field: z.enum(['email', 'phone', 'company']), visibility: z.enum(['PUBLIC', 'VERIFIED_USERS', 'CONNECTIONS', 'ONLY_ME']) })
  .strict();

export const messageSchema = z.object({ conversationId: uuid, body: text(1, 4000) }).strict();

export const postSchema = z
  .object({ collegeId: uuid, body: text(0, 5000), imagePath: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/, 'Invalid photo').optional() })
  .strict()
  .refine((v) => v.body.length > 0 || !!v.imagePath, 'Write something or add a photo');
export const goalsSchema = z.object({ goals: z.string().max(500) }).strict();
export const commentSchema = z.object({ postId: uuid, body: text(1, 2000) }).strict();
export const mentorRequestSchema = z.object({ mentorId: uuid, message: optionalText(1000) }).strict();
export const mentorProfileSchema = z
  .object({ available: z.boolean(), areas: z.string().max(500).optional(), bio: optionalText(1000), maxMentees: z.coerce.number().int().min(1).max(50) })
  .strict();

export const jobSchema = z
  .object({
    collegeId: uuid,
    title: text(3, 140),
    company: text(2, 140),
    description: text(20, 5000),
    location: optionalText(120),
    salaryRange: optionalText(80),
    applyUrl: z
      .string()
      .optional()
      .refine((s) => !s || safeUrl(s) !== null, 'Enter a valid http(s) link')
      .transform((s) => (s ? safeUrl(s) : null)),
  })
  .strict();

export const eventSchema = z
  .object({
    collegeId: uuid,
    title: text(3, 140),
    description: text(10, 5000),
    location: optionalText(160),
    startsAt: z.string().datetime({ offset: true }),
    endsAt: z.string().datetime({ offset: true }).optional(),
    visibility: z.enum(['PUBLIC', 'COLLEGE']),
  })
  .strict();

export const statusReviewSchema = z.object({ id: uuid, decision: z.enum(['APPROVED', 'REJECTED']) }).strict();

export const createOrderSchema = z
  .object({
    collegeId: uuid,
    amountPaise: z.number().int().min(100).max(50_000_000),
    provider: z.enum(['RAZORPAY', 'MANUAL_UPI']),
    campaign: optionalText(120),
  })
  .strict();

export const razorpayVerifySchema = z
  .object({ razorpay_order_id: z.string().max(64), razorpay_payment_id: z.string().max(64), razorpay_signature: z.string().max(256) })
  .strict();

export const utrSchema = z.object({ donationId: uuid, utr: z.string().trim().regex(/^[A-Za-z0-9]{10,22}$/, 'Enter a valid UTR / reference number') }).strict();
export const manualConfirmSchema = z.object({ donationId: uuid, decision: z.enum(['PAID', 'FAILED']) }).strict();
export const gatewayConfigSchema = z
  .object({ collegeId: uuid.optional(), provider: z.enum(['RAZORPAY', 'MANUAL_UPI']), isEnabled: z.boolean(), displayName: optionalText(80), vpa: z.string().trim().regex(/^([\w.-]{2,256}@[a-zA-Z]{2,64})?$/).optional(), payeeName: optionalText(80) })
  .strict();

// SUPER_ADMIN — the public legal pages (About us / Terms / Privacy policy), saved in platform_settings.
export const legalPageSchema = z.object({ key: z.enum(LEGAL_PAGES), title: text(2, 120), body: text(0, 20000) }).strict();

export const fcmRegisterSchema = z.object({ token: z.string().min(20).max(4096), deviceInfo: z.string().max(300).optional() }).strict();
export const notificationReadSchema = z.object({ ids: z.array(uuid).max(100).optional() }).strict();
