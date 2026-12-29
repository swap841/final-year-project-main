# Demo-day runbook

One page. What to check before the demo, what to do when something breaks.

## 1. The day before

- [ ] `GET /api/health` → `{"ok":true,"db":"up",…}`. If it says `db:"down"`, Supabase is the problem.
- [ ] Migrations applied on Supabase, in order: the highest number in `supabase/migrations/` is the last
      one run (currently 020). Check: `select count(*) from supabase_migrations.schema_migrations;`
      or just run the SQL test files — a missing migration shows up there.
- [ ] Vercel env: `APP_URL` (exactly the production URL), `NEXT_PUBLIC_SUPABASE_URL`,
      `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`; optionally Razorpay, SMTP, FCM,
      `UPSTASH_REDIS_*`, `RATE_LIMIT_*`.
- [ ] Sign in with the demo account: dashboard loads, feed shows posts, a message sends.
- [ ] One student account is verified; one faculty account sees the verification queue.
- [ ] If MFA is on (`platform_settings.mfa_enforcement = true`): the admin has an authenticator app
      enrolled and the recovery path from `docs/SETUP.md` (section 12) is known.
- [ ] Optional: push notification works (the bell prompt → allow → a test notification arrives).

## 2. The 5-minute smoke path (run it on the morning of the demo)

1. `/` loads, the stats show numbers, no console errors.
2. Sign in with Google → dashboard.
3. Feed: post something, like it, comment.
4. Directory → a profile → Message → send a message.
5. Faculty: verification queue → open a request → approve.
6. Admin: users list (page 1, page 2), donations page.
7. `/api/health` still `ok`.

## 3. If something breaks

| Symptom | First thing to check | Fix |
|---|---|---|
| A page shows "This page failed to load" | Vercel → Logs → Functions (the error message) | click **Try again** (the error boundary re-renders); if it repeats, fix or roll back |
| A deploy broke the app | Vercel → Deployments | **Promote** the previous production deployment (instant, no rebuild) |
| A migration broke the database | which migration | run its rollback from `supabase/rollbacks/NNN_*_rollback.sql` |
| `/api/health` returns 503 `db:"down"` | Supabase status page / project | wait, or restore from a backup (below) |
| Everyone gets 429 "Too many requests" | `RATE_LIMIT_*` env, the shared college IP | raise `RATE_LIMIT_API_IP_PER_MIN` (default 600), redeploy |
| Admin locked out of MFA | `docs/SETUP.md` → Two-factor authentication → recovery | remove the factor (`delete from auth.mfa_factors where user_id = …`) or set `mfa_enforcement` false |
| Payments fail | Razorpay dashboard → the order; Vercel logs for `webhook.*` | check `RAZORPAY_WEBHOOK_SECRET`; a failed webhook returns 500 and Razorpay retries it |
| Emails not arriving | `SMTP_*` env | Gmail needs an app password + 2-Step Verification; invites still work — copy the link |
| Push not arriving | browser permission, service worker | allow notifications again; the bell falls back to polling every 20 s |

## 4. Restore a Supabase backup (last resort)

1. Supabase → Database → Backups → pick the snapshot → **Restore** into a new project (safer than
   restoring over the live one).
2. Point `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` at
   the restored project in Vercel → redeploy.
3. Re-apply any migration that is newer than the snapshot, then run the SQL tests.

## 5. What to look at if the demo feels slow

- `GET /api/health` → `ms` is the database round trip.
- Vercel → Logs: slow function invocations; errors show as one-line JSON (`event`, `error`).
- The query timings we measured on seeded data are in `docs/PERF_BASELINE.md`.
- The rate limiter and the role cache are in memory per instance — a cold start is a little slower once.
