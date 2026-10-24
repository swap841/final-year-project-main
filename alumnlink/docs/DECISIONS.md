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
21. CSRF: API routes check `Origin === NEXT_PUBLIC_APP_URL`; server actions rely on Next.js' built-in origin check; webhooks use HMAC signatures instead.
22. Landing testimonial is read from `platform_settings` key `landing_testimonial` (`{"quote","name","role"}`); hidden if absent — no fake quotes.
23. CSV exports are generated client-side from the rows on the current page (prefix-escaped against spreadsheet formula injection).
24. Unused primitives from the brief (dropdown, data-table, `/_kit` route) were not created; tables use `Table` + `Pagination`, menus are inline.
25. Hidden `supabase/.local-stub.sql` and `.local-rls-test.sql` are local-only helpers used to validate migrations + RLS on vanilla Postgres. Never run them on Supabase.
