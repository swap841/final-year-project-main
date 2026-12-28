# AlumnLink — test and deploy checklist

Follow this in order. Each step says exactly what to click or run and what you should see.

---

## 0. What was changed (short list)

| Area | Change | File |
|---|---|---|
| Security | `directory_search` is authenticated-only, verified-only, and the college/search filter now applies to students too | `supabase/migrations/012_security_fixes.sql` |
| Security | a member cannot change their own `college_id` / `department_id` | same migration (trigger) |
| Security | `audit_logs` is append-only | same migration (trigger) |
| Security | rate limit on every `/api/*` route (120/min per IP) | `src/middleware.ts`, `src/lib/rate-limit.ts` |
| Security | CSP with a per-request nonce (no `unsafe-inline`) | `src/lib/csp.ts`, `src/middleware.ts` |
| Security | timeouts on SMTP, FCM and Razorpay calls | `src/lib/timeout.ts`, `mailer.ts`, `fcm-admin.ts`, `razorpay.ts` |
| Fix | `/api/stats` returns 503 with a log instead of null | `api/stats/route.ts`, `queries/stats.ts` |
| Fix | `/api/health` checks the database (2 s timeout, 503 when down) | `api/health/route.ts` |
| Fix | webhook JSON parse guarded | `api/payments/webhook/[provider]/route.ts` |
| Fast | DB indexes for the hot queries | `supabase/migrations/013_performance_indexes.sql` |
| Fast | debounced directory search | `components/directory/DirectorySearch.tsx` |
| Fast | loading skeletons for feed, messages, notifications, directory | `**/loading.tsx` |
| Fast | stats cached 60 s; compression on; immutable cache for `/_next/static` | `next.config.mjs`, `queries/stats.ts` |
| Fast | avatars via `next/image` (resized, WebP) and uploads converted to WebP | `components/ui/display.tsx`, `components/ui/file-upload.tsx`, `next.config.mjs` |
| UI | 3D hero respects `prefers-reduced-motion` | `components/landing/Hero.tsx` |
| Ops | CI (typecheck, lint, build, SQL tests), Dependabot, backup + staging docs | `.github/`, `docs/BACKUP.md`, `docs/STAGING.md` |

---

## 1. Run the SQL migrations in Supabase  ← do this first

Open Supabase → your project → **SQL Editor** → **New query** → paste the whole file → **Run**.

Order matters. `001 … 011` are already applied; run the two new ones:

1. `alumnlink/supabase/migrations/012_security_fixes.sql`
2. `alumnlink/supabase/migrations/013_performance_indexes.sql`

Then check they worked (same SQL editor, new query):

```sql
-- 012: the directory function must NOT be executable by anon
select has_function_privilege('anon', 'public.directory_search(text,uuid,int,int)', 'execute');   -- expect false
select has_function_privilege('authenticated', 'public.directory_search(text,uuid,int,int)', 'execute'); -- expect true

-- 012: the two triggers exist
select tgname from pg_trigger where tgname in ('pin_member_college_students','pin_member_college_alumni','audit_logs_append_only');

-- 013: the new indexes exist
select indexname from pg_indexes where indexname like 'idx_%';
```

If a statement says “already exists” that is fine. If it errors, copy the error text and fix before continuing.

---

## 2. Environment variables (Render → Environment, and `.env.local` for local)

Every key from `alumnlink/.env.example` must be set. The ones that matter for the fixes:

| Key | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<project>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | service-role key — server only, never in a `NEXT_PUBLIC_` var |
| `APP_URL` | `https://<your-render-url>` (or `http://localhost:3000` locally) |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | from Razorpay |
| `SMTP_*` | Gmail + app password |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | one-line JSON on Render |

Never commit `.env.local`. Only `NEXT_PUBLIC_*` values reach the browser.

---

## 3. Supabase dashboard settings

1. **Backups** — Database → Backups: confirm daily backups are on. Then follow `docs/BACKUP.md` for the restore test.
2. **Auth → URL Configuration** — add `https://<your-render-url>/auth/callback` to the redirect allow-list (and `http://localhost:3000/auth/callback` for local).
3. **Auth → Providers → Google** — enabled, with the client id/secret.
4. **Auth → Multi-Factor Auth** — enable TOTP (this is the admin 2FA item; the app-side gate still has to be added).
5. **Storage** — the buckets `avatars`, `post-images`, `event-banners`, `verification-docs` and their policies come from `004_storage.sql` (already applied). Do not make `verification-docs` public.
6. **Database → Backups** and **Logs** are where you look when `/api/health` returns 503.

---

## 4. Local test run (before deploying)

```bash
cd alumnlink
npm install
cp .env.example .env.local     # fill the keys
npm run typecheck              # expect: no errors
npm run lint                   # expect: no warnings or errors
npm run build                  # expect: build succeeds
npm run dev                    # http://localhost:3000
```

### Test each fix in the browser

| # | Do this | Expect |
|---|---|---|
| 1 | Open `/directory` in a private window (signed out) | “Sign in to see the directory” — no member names |
| 2 | Sign in as a verified student, open `/directory`, pick a college | Only that college's members appear |
| 3 | Open `/api/stats` | JSON with numbers (not `{"stats":null}`) |
| 4 | Open `/api/health` | `{"ok":true,"db":"up",...}` |
| 5 | Stop the Supabase project (or set a bad URL) and open `/api/health` | HTTP 503, `{"ok":false,"db":"down"}` |
| 6 | Open DevTools → Network → any page → response headers | `content-security-policy` has a `nonce-…` and no `unsafe-inline` in `script-src` |
| 7 | Run `for i in $(seq 1 130); do curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/api/stats; done \| sort \| uniq -c` | some 429s at the end |
| 8 | Upload a JPEG as your avatar or a post photo | file saved as `.webp` in Storage; avatar loads |
| 9 | Like a post | the count changes at once, and stays after a refresh |
| 10 | Sign in, open `/feed`, `/messages`, `/notifications` | a skeleton shows briefly, then the page |
| 11 | Open the landing page with “Reduce motion” on (OS setting) | static SVG hero, no 3D |
| 12 | Type in the directory search box | results appear ~300 ms after you stop typing |
| 13 | Make a donation with Razorpay test keys | status becomes PAID; receipt email; webhook returns 200 |
| 14 | Send a POST to `/api/payments/webhook/razorpay` with a bad signature | 401 |
| 15 | Sign out, try `/dashboard` | redirected to `/login?next=/dashboard` |

### Run the tests

```bash
# SQL tests (needs Postgres 15 + the stub; CI runs these too)
psql -v ON_ERROR_STOP=1 -f supabase/.local-stub.sql
for f in supabase/migrations/*.sql; do psql -v ON_ERROR_STOP=1 -f "$f"; done
psql -v ON_ERROR_STOP=1 -f supabase/seed.sql
psql -v ON_ERROR_STOP=1 -f supabase/tests/012_security_fixes.sql
psql -v ON_ERROR_STOP=1 -f supabase/tests/013_performance_indexes.sql

# live checks against a running app
APP_URL=http://localhost:3000 pytest -q tests
```

---

## 5. Deploy on Render

1. Push to `main` → Render auto-deploys (or **Manual Deploy**).
2. Settings: root directory `alumnlink`, build `npm install && npm run build`, start `npm start`, health check path `/api/health`.
3. After the deploy finishes, open these in order:
   - `https://<app>/api/health` → `{"ok":true,"db":"up"}`
   - `https://<app>/api/stats` → numbers
   - `https://<app>/` → landing page loads, no console errors
   - `https://<app>/directory` signed out → sign-in prompt
4. Check Render → Logs for `[health]`, `[stats]`, `[action]` errors.
5. GitHub → Actions: the `CI` workflow should be green (typecheck, lint, build, SQL tests).

---

## 6. Rollback

- Render → Deploys → pick the previous deploy → **Rollback**.
- If a migration caused the problem: migrations are not reversible by file. Write a new migration that undoes the change (never edit 012/013), or restore the Supabase backup from step 3.

---

## 7. Still needs your account (not in the code)

| Item | Where |
|---|---|
| Redis / Upstash rate-limit store (needed before a second Render instance) | create a DB, add `UPSTASH_REDIS_REST_URL` + token, then wire `lib/rate-limit.ts` |
| Cloudflare CDN in front of Render | Cloudflare dashboard |
| Sentry error tracking | sentry.io project → `SENTRY_DSN` |
| Uptime alert on `/api/health` | any uptime monitor (UptimeRobot, Better Stack) |
| Staging site | `docs/STAGING.md` |
| Admin 2FA gate in the app | Supabase Auth → MFA (TOTP) |
| Signed-in devices list | Settings → Account (not built) |
