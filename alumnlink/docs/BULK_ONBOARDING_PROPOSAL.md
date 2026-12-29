# Bulk onboarding proposal (Phase 1, item 1.6) — NOT BUILT

Waiting for the owner's approval. Nothing in this file exists in the code yet.

**Problem:** with 2,000 students, one-by-one approval in `/faculty/verification-queue` is too slow.
Today a student signs in with Google, picks the college, uploads an ID and waits; a faculty member
opens each request and clicks Approve.

Two separate bottlenecks — pick either or both:

| | Bottleneck | Fix | Effort |
|---|---|---|---|
| **A** | A faculty member approves 2,000 requests one at a time | **Bulk approve** in the queue | ~1 day |
| **B** | Every student must be told to sign in, pick the right college and the right role | **CSV roster import** → pre-made invites | ~1.5 days |

---

## A. Bulk approve (recommended first)

**What the admin sees:** on `/faculty/verification-queue`, a checkbox per row, a "select all on this
page" box, and a bar: "Approve N selected · Reject N selected". A confirm dialog states the count.

**Server action** `bulkReviewVerification({ ids: uuid[], decision: 'APPROVED' | 'REJECTED', notes? })`
in `lib/actions/verification.ts`:

1. `requireRole(['FACULTY', 'COLLEGE_ADMIN'], { collegeId })` — **one college only**, and every id must
   belong to that college (`verification_requests.college_id = collegeId`) — any id from another college
   fails the whole call (no partial silent success).
2. `zod`: `ids` an array of uuid, `.min(1).max(100)`, `decision` enum, `notes` optional text.
3. Update in one statement: `update verification_requests set status = $decision, reviewed_by = auth.uid(),
   reviewed_at = now() where id = in (ids) and college_id = $college and status = 'PENDING' returning user_id`
   — the existing RLS policy `vr_update` (FACULTY/COLLEGE_ADMIN of the college, `user_id <> auth.uid()`)
   already permits this; the `status = 'PENDING'` guard makes it idempotent.
4. One `audit(me.userId, 'verification.bulk_' + decision, 'verification_requests', null, { ids, count })`
   — the audit log is append-only, so this is the tamper-resistant record.
5. `notify()` the students (the same notification the single-review action sends), batched in one
   `insert` instead of 100 calls.
6. `revalidatePath('/faculty/verification-queue')`.

**Rules honoured:** restricted by college (step 1), audit-logged (step 4), no RLS weakening, no new
dependency. **Rate limit:** reuse the per-user limiter — 10 bulk calls/hour per user.

**Risk:** a mis-click approves 100 people. Mitigation: confirm dialog showing the count and the college
name; a `decision` must be explicit (no default); the action only touches PENDING rows.

**Tests:** unit test for the scope filter (an id from another college → the call fails, nothing updated);
a SQL test that a FACULTY of college A cannot update a request of college B.

---

## B. CSV roster import

**What the admin sees:** `/college-admin/roster` — upload a CSV (or paste rows) with columns
`email, full_name, role (STUDENT|ALUMNI), enrollment_no, admission_year, grad_year, department`.
A preview table shows valid rows, invalid rows and duplicates before anything is written.

**How it works:**

1. Client parses nothing sensitive — it sends the CSV text to a **server action** (file ≤ 1 MB, ≤ 2,000 rows).
2. Server parses (a tiny hand-written CSV parser — no new dependency), validates each row with a zod
   schema, and **rejects the whole file** if any row is invalid, listing the bad rows and the reason.
3. `requireRole(['COLLEGE_ADMIN'], { collegeId })` — the college comes from the admin's own scope, never
   from the CSV. `role` may only be `STUDENT` or `ALUMNI` (staff are still invite-only, as today).
4. For each row: insert into `invites (email, role, college_id, institution_id, department_id, invited_by)`
   with the existing 7-day expiry. A duplicate email that already has a PENDING invite in this college is
   skipped and reported, not an error.
5. `audit(me.userId, 'roster.import', 'invites', null, { count, college_id, file_name })`.
6. The student opens the invite link → Google sign-in → the existing trigger `attach_pending_invite`
   attaches the role automatically → they upload an ID → normal verification (or bulk approve, option A).

**What this does NOT do:** it does not mark anyone verified. The ID check and the faculty approval stay.

**Rules honoured:** college from the admin's scope, CSV values treated as plain text (never as a formula
or an SQL fragment), audit log, no schema change needed (the `invites` table already has every column).
**Limits:** 2,000 rows per file, 10 imports/hour per user, `email` normalised to lower-case.

**Risks:** a wrong email list creates 2,000 invites to strangers — the preview step and a confirm dialog
showing the first 10 rows are the guard. Invites are revocable (`/api/invites/revoke` already exists).

---

## Recommendation

1. Build **A (bulk approve)** first — it is small, uses the existing tables and policies, and removes
   the actual 2,000-click problem.
2. Build **B (CSV roster)** only if you want the college to hand out the list instead of students
   self-registering. It reuses the invite flow that already exists.

**What I need from you before building:** which of A / B (or both), and whether a bulk approval may
include requests that are `NEEDS_CORRECTION` (I would say no — only PENDING).
