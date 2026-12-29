# DECISIONS

Every assumption made while building AlumnLink autonomously.

## Scope & environment
1. **Code-only delivery.** The owner chose "Write Next.js + Supabase code only". The app lives in the `alumnlink/` folder and is deployed to Render.
2. **First version = core scope** (owner skipped the scope question → default): landing, Google login, onboarding + verification, invite hierarchy, all admin panels, directory, connections, realtime messaging, jobs, events, notifications + FCM, donations (Razorpay + manual UPI).
   **Not built yet (deferred, schema + RLS already exist):** feed (posts/likes/comments UI), mentorship UI, announcements UI, super-admin feature-flag settings page, moderation queue, Cashfree / PayU / Stripe adapters.
3. **Payments:** owner picked **Razorpay**. Implemented adapters: `razorpay` and `manual-upi` (zero fees, no keys). The `PaymentProviderAdapter` interface + `payment_provider` enum already include CASHFREE/PAYU/STRIPE so they can be added as new files in `src/lib/payments/` without schema changes.
4. **Email:** owner will use their own new mailbox → Nodemailer SMTP (`SMTP_*`). If SMTP is not configured, invite creation still works and the admin gets a "Copy invite link" button.
5. **Auth:** Supabase Auth + Google only (owner said "supabase google signin or firebase google signin" → Supabase chosen per the brief; Firebase Auth not built).
6. **Stitch export not found.** No folder with `code.html`/`screen.png` existed in the project. `design/` and a real screen-by-screen mapping could not be produced; `docs/DESIGN_MAP.md` lists the intended screen → route mapping so the export can be reconciled later. All screens were designed with the Section 3 tokens.
7. **Package manager:** dependencies were installed with yarn (`yarn.lock` committed). Render build command: `yarn install --frozen-lockfile && yarn build`. `.yarnrc` sets `--ignore-engines` because one Supabase sub-package declares Node ≥ 22 (Render's default Node 22 satisfies it anyway).
8. **TypeScript pinned to 5.x** — Next 15 does not support the TypeScript 7 native compiler.
9. **Git:** the workspace root is already a git repo managed by the platform, so no nested repo / per-phase commits were created. Run `git init` inside `alumnlink/` when you move it to its own repository.
10. **`next lint`** is used (deprecated in Next 16 but supported in 15). ESLint flat config in `eslint.config.mjs`.

## Data & security
11. `public.users` is created by the `handle_new_user` trigger; `attach_pending_invite` then auto-assigns any pending invite role. Existing users accept via `/invite/[token]` → `/api/invites/accept` → `accept_invite_for()` (service role only).
12. STUDENT/ALUMNI roles are inserted **server-side with the service role** in `lib/actions/onboarding.ts#chooseRole` (only those two roles are ever accepted there). There is no client INSERT policy on `user_roles`.
13. "Verified" = an APPROVED verification request OR any staff role (`is_verified()`).
14. Directory for anonymous visitors uses `directory_search()` (SECURITY DEFINER) which never returns email/phone; company is returned only to signed-in users unless the member set it to "Only me".
15. Profile contact fields obey `privacy_settings` via `visible_fields()`. Defaults: email/company → verified members, phone → connections.
16. Connections are allowed only between verified users who share a college/university network (`shares_college`).
17. Jobs/events inserted by anyone except that college's COLLEGE_ADMIN (or SUPER_ADMIN) are forced to PENDING by trigger. College-admin events are therefore auto-approved.
18. Donation totals/counts come from `donation_summary()` (SUM/COUNT at query time; no counters stored). It is executable by service role only and called after `requireRole`.
19. Admin stats pages use the service-role client **after** `requireRole()` and always filter by the caller's scope.
20. Rate limiting is in-memory (single Render instance). Message limit is enforced inside the `sendMessage` server action; the auth-callback limit in middleware.
21. CSRF: API routes check `Origin === APP_URL`; server actions rely on Next.js' built-in origin check; webhooks use HMAC signatures instead.
22. Landing testimonial is read from `platform_settings` key `landing_testimonial` (`{"quote","name","role"}`); hidden if absent — no fake quotes.
23. CSV exports are generated client-side from the rows on the current page (prefix-escaped against spreadsheet formula injection).
24. Unused primitives from the brief (dropdown, data-table, `/_kit` route) were not created; tables use `Table` + `Pagination`, menus are inline.
25. Hidden `supabase/.local-stub.sql` is a local-only helper (it fakes the Supabase auth/storage schemas) used by CI and the SQL tests in `supabase/tests/` to validate migrations + RLS on vanilla Postgres. Never run it on Supabase.

## Wave 0 and Wave 1 (security + speed fixes)
26. **Directory is signed-in only.** `directory_search` is revoked from `anon` and checks `is_verified()`; `/directory` shows a sign-in prompt to anonymous visitors. Migration 012 also fixes the WHERE precedence (college + search filters now apply to the students/alumni branch) and pins `students.college_id` / `alumni.college_id` on self-update.
27. **audit_logs is append-only** (trigger blocks UPDATE/DELETE; the only allowed update is the FK nulling `actor_id` when a user is deleted).
28. **CSP is set per request in middleware with a nonce** (`lib/csp.ts`), `script-src 'self' 'nonce-…' 'strict-dynamic'`; `next.config.mjs` keeps the other headers. Consequence: pages render dynamically — the 60 s cache for the landing stats now lives in `getPublicStats()` (`unstable_cache`), not in page revalidation.
29. **Rate limiting** covers every `/api/*` route (120/min per IP, middleware) plus the existing per-route buckets; still in-memory for a single Render instance (move to Redis when a second instance is added).
30. **Outbound calls have timeouts** (`lib/timeout.ts`): SMTP 10 s connect/greeting, 15 s socket; FCM 8 s; Razorpay order 10 s; `/api/health` DB check 2 s and returns 503 when the DB is down.
31. **`/api/stats` returns 503 when the RPC fails** (was `{stats: null}`); the RPC error is logged.
32. **Logs are one-line JSON** via `lib/log.ts` (`ts`, `level`, `event`, fields) — API errors, health, stats, webhooks.
33. **Migration 013** adds the missing indexes (notifications by time, post_likes by user, posts by author, jobs by poster, events by creator, event registrations by event, mentorship requests by student, verification requests by user).
34. **Directory search is debounced** (300 ms, client component `DirectorySearch`) and each main route has its own `loading.tsx` skeleton.
