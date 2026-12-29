# FIX_LOG — AlumnLink

One entry per fix. Phase 1 (demo blockers) was implemented on branch `fix/phase-1-demo-blockers`,
one small commit per fix. Every entry: issue → files → solution → tests → result → remaining risk.

Legend for "Issue": `AUD-nn` = the audit item, `P0-n` = a Phase 0 verification finding,
`TEST-n` = a test/CI defect found while verifying.

---

## Phase 1 — demo blockers (2026-12-29)

### P0-2 · Shared college Wi-Fi: per-IP rate limit would block a class
- **Original problem:** `/api/*` was limited at 120/min **per IP**. A college sits behind one NAT IP, so 500
  students would share one bucket and get 429s. `/auth/callback` was 20/min per IP.
- **Files:** `alumnlink/src/middleware.ts`, `alumnlink/src/lib/rate-limit.ts`, `alumnlink/.env.example`.
- **Solution:** `/api/*` is now limited **after** the session is read — by **user id** when signed in
  (`RATE_LIMIT_API_USER_PER_MIN`, default 120), by **IP** only when anonymous (`RATE_LIMIT_API_IP_PER_MIN`,
  default 600). The auth-callback IP limit is configurable too (`RATE_LIMIT_AUTH_IP_PER_MIN`, default 300).
  A forged cookie cannot skip the limit: an invalid session has no user and falls into the per-IP bucket.
  Per-route user limits (invites 10/h, payments 10/min, fcm 20/min, messages 60/min) are unchanged.
- **Tests:** `npm run typecheck`, `npm run lint` → pass. Not run: a real request burst (needs a running
  server + Supabase).
- **Remaining risk:** the limiter is still an in-process Map (single instance) — Redis is Phase 2.
  `RATE_LIMIT_*` are read in middleware (Edge runtime), so they are inlined at build time: change = redeploy.
- **Owner by hand:** Supabase Auth has its own rate limits (Auth → Rate Limits in the dashboard) — read them
  and note the numbers; the app's middleware limit is separate.

### P0-3 · Realtime: 4 feed channels per tab, no pause, no fallback
- **Original problem:** the feed opened 4 Realtime channels per open tab (`posts` INSERT, `posts` DELETE,
  `post_likes`, `post_comments`) plus the notification bell → 5 per tab. A channel was never closed when
  the tab was hidden, the channel name had `Math.random()`, and a refused socket left the UI silently stale.
- **Files:** `alumnlink/src/hooks/useRealtime.ts`, `alumnlink/src/components/feed/FeedList.tsx`,
  `alumnlink/src/app/(app)/feed/page.tsx`, `alumnlink/src/components/notifications/NotificationBell.tsx`,
  `alumnlink/src/components/messaging/ChatWindow.tsx`.
- **Solution:** Realtime now stays only for chat and notifications.
  - `FeedList` no longer subscribes to anything: it calls `router.refresh()` every 20 s while the tab is
    visible (and on tab focus) and syncs from the fresh server rows. Open comment threads reload too.
  - `useRealtime`: deterministic channel name, channel closed while `document.visibilityState === 'hidden'`
    and re-opened on return, `CHANNEL_ERROR | TIMED_OUT | CLOSED` → `onFallback()` once + retry in 5 s.
  - `NotificationBell` polls the unread count every 20 s when the socket is refused.
  - `ChatWindow` polls messages newer than the newest one every 5 s when the socket is refused.
  - Channel count now: 1 per tab on every app page (the bell), +1 on a conversation page. Was 5 on the feed.
- **Tests:** `npm run typecheck`, `npm run lint` → pass. Not run: a browser check with two tabs.
- **Remaining risk:** likes/comments are no longer live — up to 20 s stale until the poll. The feed
  re-fetches the whole page every 20 s (cheap now; revisit with cursor pagination in Phase 3).

### P0-4 · Storage: 2,000 ID uploads can exceed the 1 GB bucket
- **Original problem:** images were converted to WebP at quality 0.85 with no size target; the
  verification-docs bucket allowed 8 MB per file.
- **Files:** `alumnlink/src/components/ui/file-upload.tsx`, `alumnlink/src/components/onboarding/VerifyForm.tsx`,
  `alumnlink/supabase/migrations/015_verification_docs_size_limit.sql`,
  `alumnlink/supabase/rollbacks/015_verification_docs_size_limit_rollback.sql`.
- **Solution:** every image (avatars, post images, ID photos) is re-encoded to WebP and shrunk with a
  dimension cap (1600 px) + quality ladder (0.82 → 0.4) + scale-down rounds until it is ≤ 300 KB. A PDF is
  capped at 2 MB client-side; migration 015 lowers the bucket `file_size_limit` from 8 MB to 3 MB as the
  server-side backstop (the bucket row is updated; no table change).
- **Tests:** `npm run typecheck`, `npm run lint` → pass. Migration 015 applied on a local Postgres 15
  (stub + 001…015) without error. Not run: a real browser upload of a 4 MB photo.
- **Remaining risk:** if the browser cannot decode the image (`createImageBitmap` fails) the original file is
  uploaded — still bounded by the 5 MB client check and the 3 MB bucket limit for verification-docs.

### P0-1 · An accepted mentee could not open a chat
- **Original problem:** `can_message()` allowed a STUDENT/ALUMNI to message only an accepted **connection**.
  Accepting a mentorship sets `mentorship_requests.status = 'ACCEPTED'` but creates no connection, so the
  Message button on `/mentorship` raised "You cannot start a conversation with this user".
- **Files:** `alumnlink/supabase/migrations/014_mentorship_chat.sql`,
  `alumnlink/supabase/rollbacks/014_mentorship_chat_rollback.sql`,
  `alumnlink/supabase/tests/014_mentorship_chat.sql`.
- **Solution:** migration 014 replaces `can_message()` with the 011 body plus one branch: an ACCEPTED
  `mentorship_requests` row between the caller and `other` (either direction). PENDING/DECLINED do not count.
  Same signature, same grants. Rollback restores the 011 body.
- **Tests:** ran the full chain on a local Postgres 15 (stub + 001…015 + seed) then `tests/014_mentorship_chat.sql`:
  accepted mentee → allowed; pending → blocked; stranger → blocked; `start_conversation` returns an id;
  mentor → mentee allowed. **Before 014 the same test fails** at "accepted mentee cannot message the mentor".
- **Remaining risk:** a mentorship that is later declined/withdrawn keeps the chat open (it is a chat, not
  access to data) — acceptable; say so if you want it closed.
- **Owner by hand:** apply migration 014 on Supabase (SQL editor), then run the test file if you like.

### TEST-1 · `tests/012_security_fixes.sql` failed on the live code (CI sql job red)
- **Original problem:** two defects in the test itself.
  1. the AL-02 block expected `directory_search(null, college2)` to return 0 rows for a college-1 caller —
     but the directory is global for verified members (the `/directory` page lists every college). The
     function returned the college-2 student, so the test raised "college filter leaked 1 row".
  2. the cleanup deleted the test audit row, but the append-only trigger blocks DELETE (also for the owner).
- **Files:** `alumnlink/supabase/tests/012_security_fixes.sql`.
- **Solution:** the AL-02 block now asserts the real property — every returned row belongs to the filtered
  college (both colleges) — and the cleanup disables the `audit_logs_append_only` trigger for that one
  statement and re-enables it.
- **Tests:** full local run — 012, 013, 014 all PASS.
- **Question for the owner:** this fix assumes the directory is meant to be cross-college (visible to any
  verified member). If you want it college-scoped instead, that is a different change to `directory_search`
  — tell me and it becomes its own item.

### CI-1 · the sql job only ran the 012 test
- **Files:** `.github/workflows/ci.yml`.
- **Solution:** the sql job now loops over `alumnlink/supabase/tests/*.sql` (012, 013, 014) and the
  migrations step name no longer says 001-012.

### Docs
- `alumnlink/docs/CONTROL_FLOW.md` updated (rate-limit line, messaging line, feed line).
- `alumnlink/docs/BULK_ONBOARDING_PROPOSAL.md` — proposal only, **not built** (waiting for approval).

---

## Not done in Phase 1 (by design)

| Item | State |
|---|---|
| CSV roster import / bulk approval for 2,000 students | proposal only — see `docs/BULK_ONBOARDING_PROPOSAL.md`, waiting for the owner |
| Supabase Auth's own rate limits | owner must read them in the dashboard (Auth → Rate Limits) |
| Redis rate-limit store, MFA, origin check, RLS tightening, dependency upgrade | Phase 2 |
| Middleware call reduction, pagination, explain analyze, caching, region | Phase 3 |
| Dockerfile, AWS notes | Phase 4 |
| Unit tests, k6, Sentry | Phase 5 |

## Verification commands used

```bash
cd alumnlink
npm run typecheck      # PASS
npm run lint           # PASS (0 warnings)
npm run build          # NOT verified in this sandbox (1.6 GB RAM — the worker runs out of memory)
# SQL: local Postgres 15 (pgserver) — .local-stub.sql, 001…015, seed.sql, then supabase/tests/*.sql → all PASS
```

---

## Phase 2 — security (2026-12-29)

Branch `fix/phase-2-security` (on top of `fix/phase-1-demo-blockers`), one commit per fix.

### AUD-02 · A COLLEGE_ADMIN could delete a user who also belonged to another college
- **Original problem:** `deleteUser` decided access with `targetCollegeIds.some(...)` — "shares any college".
  A user with roles in college A and college B could be deleted by the admin of college A; the delete
  cascades their `user_roles`, `students` and `alumni` rows out of college B.
- **Files:** `alumnlink/src/lib/actions/user-management.ts`.
- **Solution:** every active role of the target must be inside the caller's scope (college ids for a
  COLLEGE_ADMIN, university ids for a UNIV_ADMIN); a SUPER_ADMIN role is never in scope for a non-super
  admin. Otherwise: "This user also has a role outside your college or university. Ask a super admin…".
- **Tests:** typecheck + lint pass. Not unit-tested (no test framework until Phase 5).
- **Remaining risk:** none known — the last-super-admin and self-delete guards are unchanged.

### AUD-05 · The origin check accepted any host that reached the deployment
- **Original problem:** `assertSameOrigin` allowed `x-forwarded-host` and the request's own `Host` in
  addition to APP_URL, so a custom domain pointed at the deployment (or a spoofed header) counted as
  same-origin.
- **Files:** `alumnlink/src/lib/http.ts`.
- **Solution:** compare the Origin host only with APP_URL (NEXT_PUBLIC_APP_URL fallback). With APP_URL
  unset (local dev) it still falls back to the request host.
- **Tests:** typecheck + lint. **NOT tested behind the real proxy** — after deploy, check one POST from
  the production origin (invite create) returns 401/200 as expected, and that `APP_URL` equals the
  production origin exactly (no trailing path).
- **Remaining risk:** if APP_URL is wrong or missing on Vercel every mutation API call returns 403.
  Check APP_URL in Vercel env before merging.

### AUD-01 + AUD-06 · Rate limiter: one interface, in-memory + Upstash Redis
- **Original problem:** the limiter was a module-level Map — per instance, so on serverless the
  sensitive caps (invites, payments, messages, fcm, auth callback) were advisory. At 50k keys the map was
  cleared wholesale, resetting every limit at once.
- **Files:** `alumnlink/src/lib/rate-limit.ts`, all 9 call sites (`middleware.ts`, `api/fcm/register`,
  `api/invites/create`, `api/payments/create-order`, `api/payments/verify`, `lib/actions/social.ts`,
  `lib/actions/feed.ts`, `lib/actions/mentorship.ts`), `.env.example`.
- **Solution:** `RateLimitStore` interface with `memoryStore` (always on; evicts the oldest bucket at the
  cap instead of clearing all) and `redisStore` (Upstash REST, fixed window, `INCR` + `PEXPIRE` in one
  pipeline, 1.5 s timeout). `rateLimit(key, limit, windowMs, { durable: true })` → Redis when configured,
  else memory; any Redis error logs `rate_limit.redis_fallback` and the memory store answers.
  `durable` is set on the sensitive buckets only — the high-volume per-user/per-IP API caps stay in
  memory so the free quota is not spent on them.
- **Quota (checked 2026-12-29):** Upstash free = 500K commands/month, 250 MB, 10 GB bandwidth; over
  quota commands return an exception (handled by the fallback). Each durable check = 2 commands →
  ~250K sensitive actions/month.
- **Tests:** typecheck + lint. Not run: a real Redis round trip (no Upstash account here).
- **Owner:** create an Upstash Redis database and set `UPSTASH_REDIS_REST_URL` +
  `UPSTASH_REDIS_REST_TOKEN` in Vercel. Without them nothing changes (memory limiter).

### AUD-21 + AUD-22 · RLS: likes/comments scoped to the post's college; platform_settings super-admin only
- **Files:** `supabase/migrations/016_rls_tightening.sql`,
  `supabase/rollbacks/016_rls_tightening_rollback.sql`, `supabase/tests/016_rls_tightening.sql`.
- **Solution:** `post_likes` and `post_comments` select+insert now require the post's college to be in
  `my_college_ids()` (or super admin) — the same rule as `posts_select`. `platform_settings` select is
  super admin only (the landing page reads its testimonial through the service role, unaffected).
- **Tests:** local Postgres 15 — 016 test PASSES after the migration and FAILS before it (student A
  sees 2 likes before, 1 after; a like/comment on another college's post is refused; platform_settings
  hidden from a student, visible to the super admin). 012/013/014/017 still pass.

### AUD-32 · A retried payment webhook was skipped even when it had never been processed
- **Files:** `alumnlink/src/app/api/payments/webhook/[provider]/route.ts`.
- **Solution:** on a duplicate `payment_events.event_id` the row is read back — `processed_at` set → 200
  duplicate; `processed_at` null → settlement runs now. A settlement error returns 500 so the gateway
  retries; the row stays unprocessed for the retry. Settlement is idempotent (`settleDonation` only moves
  CREATED/PENDING rows).
- **Tests:** typecheck + lint. Not run: a live Razorpay retry.

### AUD-03 · TOTP MFA for the admin roles (behind a flag)
- **Files:** `supabase/migrations/017_mfa_enforcement.sql`, `supabase/rollbacks/017_…_rollback.sql`,
  `supabase/tests/017_mfa_enforcement.sql`, `src/lib/mfa.ts`, `src/lib/permissions.ts`,
  `src/middleware.ts`, `src/app/(app)/mfa/page.tsx`, `src/components/auth/MfaForm.tsx`,
  `src/app/(app)/settings/account/page.tsx`, `docs/MFA.md`.
- **Solution:** flag `platform_settings.mfa_enforcement = true` (default off). When on, an admin session
  must be aal2: middleware redirects to `/mfa`; `requireRole` throws; and the RLS admin helpers
  (`is_super_admin`, `has_role_in_college` for admin roles, `is_univ_admin_of`, `is_univ_admin_of_college`)
  return false for an aal1 session. Faculty/TPO/students are never gated. `/mfa` enrols (QR + secret)
  and verifies a TOTP code; settings/account links to it. Recovery + kill switch in `docs/MFA.md`.
- **Tests:** local Postgres 15 — 017 test PASSES (flag off → unchanged; flag on → aal1 admin helpers false,
  aal2 pass; faculty not gated; flag off → restored). typecheck + lint pass.
- **Not verified:** the live Supabase TOTP enrol/verify round trip (needs the live project with TOTP
  enabled in Supabase Auth).
- **Owner:** enable TOTP in Supabase Auth → Authentication → Multi-Factor Authentication first.

### AUD-04 · Dependency upgrade: zod 3.25.76 → 4.6.7
- **Files:** `alumnlink/package.json`, `alumnlink/src/components/onboarding/VerifyForm.tsx`.
- **Solution:** zod 4.6.7 (GHSA-mrhx-c7xc-m3w5 has no fix on 3.x; 4.6.6 is the first patched release).
  `z.coerce.number()` has an `unknown` input type in zod 4 → the verify form is typed with
  `z.input<typeof schema>`. `z.string().uuid()` is RFC-4122 strict now; every id comes from
  `gen_random_uuid()` (v4), so real data is fine.
- **Tests:** typecheck + lint pass; a runtime smoke test of the validators under zod 4 passes
  (verification, invite, job, post, message schemas, strict-mode and URL checks).
- **Still open:** postcss <=8.5.22 via `next 15` (build-time; the fix is a next 16 major) — not upgraded.
- **Note:** the repo has no lockfile committed (no yarn.lock, no package-lock.json). Worth adding one.

### Verification summary (Phase 2)

```bash
cd alumnlink
npm run typecheck   # PASS
npm run lint        # PASS (0 warnings)
npm run build       # NOT verified here (1.6 GB sandbox RAM — build worker OOM, same before the changes)
# SQL: local Postgres 15 — stub + 001…017 + seed + tests 012, 013, 014, 016, 017 → all PASS
```

---

## Phase 3 — speed (2026-12-29)

Branch `fix/phase-3-speed` (on top of `fix/phase-2-security`), one commit per fix.

### Middleware: skip the session on public pages, getClaims, role cache 60 s
- **Files:** `alumnlink/src/middleware.ts`, `alumnlink/src/lib/supabase/middleware.ts`, `alumnlink/src/lib/permissions.ts`.
- **Problem:** every request (including the landing page) ran `auth.getUser()` (a network call to
  Supabase Auth), then a `user_roles` query and an `is_verified()` RPC for signed-in pages.
- **Solution:** a public page (landing, login, directory, jobs, events, invite) returns before
  `updateSession`. `/api/*` is not skipped (its per-user rate limit needs the user). `updateSession`
  and `getSession` use `supabase.auth.getClaims()` — the JWT is verified locally against the cached
  JWKS when the project uses asymmetric signing keys (a server call otherwise, same as `getUser()`).
  Middleware caches `{roles, verified}` per user for at most 60 s (in-memory, per instance, oldest
  evicted at the cap). A revoked role can survive 60 s in that gate only — `requireRole()` and RLS
  still read the database.
- **Owner:** enable **asymmetric JWT signing keys** in Supabase (Project Settings → JWT Keys) for
  `getClaims` to be local. With symmetric keys it still works, it just calls the Auth server.

### Pagination in SQL — inbox, admin user lists, feed
- **Files:** `supabase/migrations/018_pagination_rpcs.sql` (+ rollback, `supabase/tests/018_…`),
  `src/app/(app)/messages/page.tsx`, `src/lib/actions/user-management.ts`,
  `src/app/(app)/{college-admin,university-admin,super-admin}/users/page.tsx`,
  `src/app/(app)/feed/page.tsx`.
- **Inbox:** `my_conversations(p_limit default 20, p_offset default 0)` + `my_conversations_count()` +
  the existing `Pagination` component.
- **Admin users:** `admin_users_page(p_colleges, p_roles, p_limit, p_offset)` + `admin_users_count()`
  (distinct user ids, role filter in SQL, service_role only). The three actions return
  `{ users, total, page }`; the filter chips come from the fixed role list instead of the current page.
- **Feed:** cursor pagination on `(created_at, id)` — `?before=<created_at>_<id>` — instead of
  `?limit=limit+20` which re-fetched every post from offset 0. "← Newest" link returns to the top.
- **Directory:** already paged in SQL (`directory_search(…, lim, off)`) — no change.
- **Tests:** local Postgres 15 — 018 test PASSES (paging, order kept across pages, the admin RPC is
  refused for an authenticated caller).

### explain analyze on seeded data (2,000 users / 20,000 posts / 100,000 messages)
- **Doc:** `alumnlink/docs/PERF_BASELINE.md`.
- **Result:** every hot query < 10 ms; the indexes from 001 + 013 cover all of them.
  **No new index was added** (nothing justified one). Slowest: the RLS-filtered feed at 8.7 ms.

### Public data caching + the CSP nonce check
- **Files:** `src/app/(public)/page.tsx`, `src/lib/csp.ts`.
- **Testimonial** is now cached 60 s with `unstable_cache` (it was a service-role query per render);
  the stats were already cached.
- **Check result:** the per-request CSP nonce is on the request header, so Next.js renders those pages
  dynamically — `export const revalidate = 60` does not become an ISR cache today. Keeping the nonce
  is a security choice; the nonce-less CSP variant (`script-src 'unsafe-inline'`) is added but NOT
  enabled — the owner can opt in (see the note in `lib/csp.ts`).

### Vercel region
- **File:** `alumnlink/vercel.json` → `"regions": ["bom1"]` (Mumbai), so functions run next to a Mumbai
  Supabase project. **Change it if the project is in another region** (Supabase → Project Settings →
  General → Region).

### Loading skeletons + an error boundary that keeps the app shell
- **Files:** 10 new `loading.tsx` (dashboard, mentorship, connections, profile/[id], jobs/mine, the
  three admin user lists, the verification queue, college-admin donations) and `src/app/(app)/error.tsx`.
- 15 of 50 routes now have a skeleton; a failing (app) page keeps the sidebar and offers a retry.

### Verification summary (Phase 3)

```bash
cd alumnlink
npm run typecheck   # PASS
npm run lint        # PASS (0 warnings)
npm run build       # NOT verified here (1.6 GB sandbox RAM — build worker OOM, same before the changes)
# SQL: local Postgres 15 — stub + 001…018 + seed + tests 012, 013, 014, 016, 017, 018 → all PASS
# EXPLAIN ANALYZE on 2,000 users / 20,000 posts / 100,000 messages → docs/PERF_BASELINE.md
```

---

## Phase 4 — portable, not "AWS" (2026-12-29)

**Scope cut by the owner:** this is a college project, no budget, and it is not moving to AWS. So this
phase is small: one optional Dockerfile and one plain-language architecture page. No AWS resource, no
migration plan, no new abstraction.

### Dockerfile + standalone output (optional)
- **Files:** `alumnlink/Dockerfile`, `alumnlink/.dockerignore`, `alumnlink/next.config.mjs`
  (`output: 'standalone'`).
- **What it is:** a 3-stage image (deps → build → run) on `node:22-alpine` that runs
  `.next/standalone/server.js`. `NEXT_PUBLIC_*` values are build args (they are baked into the browser
  bundle); every secret is read at run time. `.dockerignore` keeps `node_modules`, `.next` and every
  `.env*` out of the image.
- **Not needed for Vercel** — Vercel deploys the same code as before; `output: 'standalone'` is ignored
  there. The image is just "the same app, runnable anywhere".
- **Not verified:** `docker build` — there is no Docker in this sandbox. Typecheck + lint pass.

### docs/ARCHITECTURE.md — the app in plain words
- **File:** `alumnlink/docs/ARCHITECTURE.md`.
- One page: the five pieces (Next.js, Supabase, FCM, Razorpay, Gmail), the request path, how login
  works, the three permission layers, where the code lives, the database in a paragraph, what is
  deliberately NOT here (no Redis by default, no queue, no Kubernetes, no second database), and a
  five-line "if you ever outgrow this".
- Written for the report / viva — short sentences, no jargon.

### README
- Deploy heading corrected to Vercel (it still said Render); added the optional Docker commands; the
  docs list now points at ARCHITECTURE.md, MFA.md, PERF_BASELINE.md, BULK_ONBOARDING_PROPOSAL.md.

### What was NOT built (and why)
| Brief item | Decision |
|---|---|
| `docs/AWS_MIGRATION.md` | not written — no AWS plan for a college project; the 5-line "if you ever outgrow this" in ARCHITECTURE.md is enough |
| put cache / storage / email / jobs behind new interfaces | not added — the rate limiter already has a store interface (Phase 2); email is one module (`lib/mailer.ts`), payments one folder (`lib/payments/`); there are no jobs. New interfaces would be abstraction without a second implementation |
| ECS Fargate, ElastiCache, k6, Sentry | not built — no budget, no need at 2,000 students |

---

## Phase 5 — proof (trimmed, 2026-12-29)

Branch `fix/phase-5-proof` (on top of `fix/phase-4-portable`).

**Scope cut with the owner:** unit tests + a runbook only. No k6 load test (no staging project, no
budget), no Sentry. The SQL tests (012, 013, 014, 016, 017, 018) are the RLS proof and already run in CI.

### Unit tests (node:test — no new dependency)
- **Files:** `alumnlink/tests/unit/*.test.ts` (7 files, 32 tests), `alumnlink/tsconfig.test.json`,
  `alumnlink/tests/unit/alias.cjs`, `package.json` script `test:unit`, CI step "Unit tests".
- **How it runs:** `npm run test:unit` → `tsc -p tsconfig.test.json` compiles the tests (and the modules
  they import) to `.test-build/` → `node --require tests/unit/alias.cjs --test .test-build/tests/unit/*.test.js`.
  The alias hook is 10 lines: tsc does not rewrite the `@/…` path alias.
- **What is covered:** `url-safety` (SSRF, javascript:/data: links, credentials), `validators` (the zod
  schemas every action uses — strict mode, coerce, url, phone), `sanitize` (control/zero-width chars,
  clamp), `csp` (nonce CSP + the nonce-less variant), `rate-limit` (memory store: N hits then 429,
  keys independent, durable:true falls back to memory), `user-scope` (the AUD-02 delete rule) and
  `feed-cursor` (the Phase 3 cursor).
- **Two small extractions so the rules are testable:** `src/lib/user-scope.ts` (`rolesInScope`, used by
  `deleteUser`) and `src/lib/feed-cursor.ts` (`parseFeedCursor` / `feedCursorFor` / `feedCursorFilter`,
  used by the feed page). Behaviour unchanged.
- **Result:** 32/32 pass locally (Node 20). CI runs the same command on Node 22.

### docs/DEMO_DAY_RUNBOOK.md
- One page: the day-before checklist, the 5-minute smoke path, an "if something breaks" table (bad
  deploy → Vercel promote previous; bad migration → the rollback script; 429 → raise `RATE_LIMIT_*`;
  MFA lockout → docs/MFA.md), and the Supabase backup-restore steps.

### Not done (on purpose)
| Brief item | Decision |
|---|---|
| k6 load test at 50/200/500/2000 virtual users | not built — needs a seeded staging project and budget; the query baseline (`docs/PERF_BASELINE.md`) is the evidence instead |
| Sentry | not added — optional, free tier; the owner can add it in 10 minutes |
| payment-settlement unit test | `settleDonation` needs the Supabase admin client + notify/mailer; it is covered by the idempotent SQL update and the webhook code, not by a unit test (would need module mocking — not worth it) |

### Verification (Phase 5)
```bash
cd alumnlink
npm run typecheck   # PASS
npm run lint        # PASS
npm run test:unit   # 32 pass, 0 fail
npm run build       # NOT verified here (1.6 GB sandbox RAM) — CI runs it
```

---

## Pre-deploy cleanup (2026-12-29)

Branch `chore/cleanup-before-deploy`. No behaviour change — deleted files that are not part of the app,
moved the PRD into docs, fixed one migration filename.

### Deleted
| Path | Why |
|---|---|
| `test_reports/` (4 files) | old agent-run test output (Oct) — not part of the app |
| `memory/` (`PRD.md`, `.gitkeep`) | agent-platform folder; the PRD was moved to `alumnlink/docs/PRD.md` (with a historical note) |
| `alumnlink/docs/WAVE_LOG.md` | the Wave 0/1 fix log — superseded by the repo-root `FIX_LOG.md` |
| `alumnlink/docs/TEST_AND_DEPLOY.md` | the pre-Phase-1 checklist — superseded by `docs/DEMO_DAY_RUNBOOK.md` + `docs/MANUAL_STEPS.md` and out of date (said "120/min per IP", migrations 012–013 only) |
| `alumnlink/PROGRESS.md` | the original build log — out of date (said feed/mentorship were "deferred") |
| `supabase/.local-rls-test.sql`, `.local-feed-test.sql`, `.local-photo-match-test.sql`, `.local-scope-test.sql` | one-off validation scripts from the build; the SQL tests in `supabase/tests/` are the live proof. `.local-stub.sql` is KEPT (CI needs it) |

### Renamed / moved
- `supabase/migrations/010_mentorship_fix.sql.sql` → **`010_mentorship_fix.sql`** (the double extension was a typo;
  the header inside already said the right name). The migration is already applied — renaming a file does not
  change the database, and a fresh run sorts it in the same place.
- `memory/PRD.md` → `alumnlink/docs/PRD.md`, with a historical note at the top.
- `docs/FILE_MAP.md` regenerated (`node scripts/gen-file-map.mjs`, 224 files).
- `.env.example`: removed 9 keys for Cashfree / PayU / Stripe — no adapter exists for them (only Razorpay + manual UPI).
- `docs/DECISIONS.md` #25 now points at `.local-stub.sql` only; README docs list updated.

### Migrations — what I did NOT do (and why)
- **No merge.** Migrations 001–018 are applied history. Merging them would change nothing on the live database
  and would make a fresh database impossible to reason about; each file is a step the database actually went
  through. 001–013 were applied earlier, 014–018 are the new ones still to apply.
- **No delete.** Nothing in 001–018 is a no-op or a duplicate: each defines something the next one depends on
  (010 is an idempotent repair for an old column name — it is a no-op on a fresh 001 but it is already applied).
- **No reorder.** The numbers are contiguous 001…018; every file sorts correctly.

### Checks after the cleanup
```bash
cd alumnlink
npm run typecheck   # PASS
npm run lint        # PASS
npm run test:unit   # 32 pass, 0 fail
# SQL suite on local Postgres 15 (stub + 001…018 + seed + tests/*.sql) → 012, 013, 014, 016, 017, 018 PASS
```

---

## Legal pages + cookie notice (2026-12-29)

Branch `feat/legal-pages-cookie-consent` (on top of `chore/cleanup-before-deploy`).
**No migration needed** — the text is stored in the existing `platform_settings` table.

### About us / Terms and conditions / Privacy policy — editable by the super admin
- **Storage:** `platform_settings` key `page_about` / `page_terms` / `page_privacy`, value `{ title, body }`.
- **Admin page:** `/super-admin/content` ("Site content" in the SUPER_ADMIN sidebar) — three cards, each a
  title + body textarea + Save. `src/app/(app)/super-admin/content/page.tsx`, `src/components/admin/LegalPageForm.tsx`.
- **Action:** `src/lib/actions/site-content.ts#saveLegalPage` — `legalPageSchema` (zod, strict) →
  `requireRole(['SUPER_ADMIN'])` → upsert `platform_settings` (service role) → `audit('settings.legal_page')`
  → `revalidatePath` for the public page. `src/lib/legal.ts` holds the three keys and titles.
- **Public pages:** `/about`, `/terms`, `/privacy` — `src/app/(public)/…/page.tsx` +
  `src/components/legal/LegalPageView.tsx`. Read through `src/lib/supabase/queries/legal.ts`
  (service role + `unstable_cache` 60 s, because `platform_settings` is super-admin only under RLS).
  An empty page shows "Not published yet". Blank lines in the body start a new paragraph.
- **Wiring:** `/about` `/terms` `/privacy` added to the middleware PUBLIC list (no login needed);
  footer links added; the SUPER_ADMIN nav gets "Site content".
- **Tests:** a `legalPageSchema` unit test (33 unit tests pass).

### Cookie notice (public pages)
- `src/components/layout/CookieConsent.tsx`, mounted in `app/(public)/layout.tsx`: a small bottom notice
  that asks the visitor to allow the sign-in cookie, with a link to /privacy and a "Got it" button
  (remembered in localStorage, `alumnlink_cookie_consent`).
- Note: the Supabase session cookie already lasts 400 days (@supabase/ssr default `maxAge`), so
  "stay logged in next time" works with no code change — the notice only says so.

---

## Post-deploy: fixes found while testing on the live site

### Site content save showed "Something went wrong" (PR #17)
- Cause: an **extra audit trigger** (`audit_platform_settings` → `audit_trigger_func()`, not in our migrations)
  read `NEW.id`; `platform_settings` has `key` as its primary key → the upsert failed.
  Owner dropped that trigger in Supabase.
- Code: `saveLegalPage` now throws `userError('Could not save the page: <db message>')` and logs
  `[site-content] upsert <code> <message> <details> <hint>`; `safeAction` logs `JSON.stringify(err)` for a
  non-Error throw (a PostgrestError is not an Error instance).

### Navbar: "Go to dashboard" for a signed-in user (PR #18)
- `src/components/landing/NavbarAuth.tsx` — reads the Supabase session cookie in the browser
  (`auth.getSession()`, local, no server call) and shows **Go to dashboard** (`/dashboard`) instead of
  **Sign in** (`/login`). `Navbar` renders it; the public layout stays a server component.

### Search fixes (PR #19)
- `/jobs`: matched title + company only → now title + company + **location**; the empty state says
  `No jobs match “x”` with a Clear search link; the input re-mounts when `q` changes.
- `/events`: had **no search box** → added (title / location), empty state, pagination keeps `?q`.
- `/directory`: the term was not sanitised (`%` / `_` became wildcards) → stripped like jobs; the empty
  state names the search.

## Phase 6 — typo-tolerant search + autocomplete (migration 020)

**Problem:** the search was `ILIKE '%term%'` — no typo tolerance ("developer" did not find "Devloper"),
no word forms, one phrase only, no ranking, no suggestions, and `%term%` cannot use an index.

**Database — `supabase/migrations/020_fuzzy_search.sql`**
- `public.fuzzy_sim(a, b)` — trigram Dice similarity in plain SQL (no extension: pg_trgm is not needed
  and not available in the local test Postgres). `fuzzy_sim('devloper','Developer') = 0.71`.
- `public.fuzzy_score(q, s)` — the whole-string similarity **or** the best single word
  ("asaha" → "Asha Rao" = 0.44). Used for every text field.
- `directory_search(q, college, lim, off)` — same signature; adds `fuzzy_score >= 0.4` and ranks
  exact prefix → substring → fuzzy → name. A **first-letter prefilter** keeps `fuzzy_score` off most rows
  (2,000 users: 1.2 s → 8 ms; the similarity term was removed from the ORDER BY for the same reason).
- `search_jobs(q, lim, off)` / `search_events(q, lim, off)` — ranked, paginated, with `total`
  (`count(*) over ()`); `search_events` repeats the `events_select` visibility rule
  (`visibility = 'PUBLIC' or college_id = any(my_college_ids())`).
- `search_suggest(q, lim)` — up to 8 rows `(kind, value, extra)` from approved job titles / companies /
  locations, upcoming events, and people **only for a verified member** (`is_verified()`), name + headline
  only. Grants: anon + authenticated.
- Test `supabase/tests/020_fuzzy_search.sql` (11 assertions) — PASS on the local Postgres;
  rollback `supabase/rollbacks/020_fuzzy_search_rollback.sql`.
- Measured on the seeded DB (2,000 users / 20,000 posts): directory search 8 ms, jobs 2 ms,
  suggestions 8 ms; a typo query on the directory ~680 ms only when thousands of names share the first
  letter (the seed data is all "Seed User N").

**App**
- `src/components/search/SearchBox.tsx` — combobox: 200 ms debounce, `search_suggest` RPC, ↑ ↓ Enter Esc,
  `role="combobox"/"listbox"`, `aria-activedescendant`; picking fills `q` and navigates.
- `/jobs` and `/events` call `search_jobs` / `search_events`; `/directory` uses `SearchBox` inside
  `DirectorySearch` (live, 300 ms) with the college select kept.
- No new dependency.

---

## Final repo check (docs only — no code change)

- Root `.gitignore` rewritten — it still carried entries from an unrelated project (agenthub, chainlit,
  android-sdk, .emergent recordings, per-file `.next` cache packs …). Now only what this repo needs.
- Deleted `alumnlink/docs/BULK_ONBOARDING_PROPOSAL.md` (a proposal that was never built).
- Stale migration numbers fixed: README (`001…005` → `001…020`), STAGING (`001…012` → `001…020`),
  BACKUP (migration-order section), MANUAL_STEPS (step 5), DEMO_DAY_RUNBOOK (`018` → `020`),
  PERF_BASELINE, PRD.
- `docs/ROUTES.md` — the SUPER_ADMIN sidebar line now lists All users and Site content.
- `docs/FILE_MAP.md` regenerated (`node scripts/gen-file-map.mjs`) — 239 files, includes the files added
  after Phase 5 (SearchBox, NavbarAuth, legal pages, MFA, site content, migration 020 …).

---

## Docs consolidation (repo cleanup, docs only)

Final doc set in `alumnlink/docs/` — 8 files:

| File | What |
|---|---|
| `SETUP.md` | **new** — owner setup in one place (was MANUAL_STEPS + MFA + BACKUP + STAGING) |
| `ARCHITECTURE.md` | how the app works (plain language, viva) |
| `ROUTES.md` | every route and who can open it |
| `CONTROL_FLOW.md` | each flow: action → file → table/policy → result |
| `FILE_MAP.md` | generated file map (239 files) |
| `DEMO_DAY_RUNBOOK.md` | demo checklist + troubleshooting |
| `PERF_BASELINE.md` | measured query timings |
| `FIX_LOG.md` | this file (moved from the repo root) |

Deleted: `MANUAL_STEPS.md`, `MFA.md`, `BACKUP.md`, `STAGING.md` (merged into `SETUP.md`),
`DESIGN_MAP.md` (mapped screens for a Stitch export that never came), `PRD.md` (the original brief),
`DECISIONS.md` (the build log — superseded by this file and ARCHITECTURE.md).
The repo root now has only `README.md` (what the project is + **configuration / env vars table** + docs
index), `package.json` and `alumnlink/`.
