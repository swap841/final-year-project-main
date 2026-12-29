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
