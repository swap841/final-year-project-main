# AlumnLink

Verified alumni and student network for Indian universities and colleges.

Next.js 15 (App Router) · Supabase (Postgres, Google login, RLS, Realtime, Storage) ·
Firebase Cloud Messaging (push only) · Razorpay or manual UPI donations · SMTP email.

Live: <https://alumnlink.vercel.app> · the application code is in [`alumnlink/`](alumnlink/).

## Run on your PC

Needs Node.js 20 or newer.

```bash
npm run setup     # installs alumnlink/
cp alumnlink/.env.example alumnlink/.env.local     # then fill the values (table below)
npm run dev       # http://localhost:3000
```

The database is Supabase: run every file in `alumnlink/supabase/migrations/` in order
(`001_schema.sql` … `020_fuzzy_search.sql`) in the Supabase SQL editor, optionally
`alumnlink/supabase/seed.sql`. Full click-paths: [`alumnlink/docs/SETUP.md`](alumnlink/docs/SETUP.md).

## Configuration (environment variables)

Put them in `alumnlink/.env.local` (local) and Vercel → Settings → Environment Variables (production).
A missing optional key only hides that feature — the app still builds and runs.

| Variable | Needed | What it does |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | anon key — safe in the browser, RLS applies |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | service-role key — **server only**, bypasses RLS (used after `requireRole`) |
| `APP_URL` | yes | the public origin, **exactly** (`https://alumnlink.vercel.app`, no trailing slash) — the origin check and redirects compare against it |
| `NEXT_PUBLIC_FIREBASE_API_KEY` `_AUTH_DOMAIN` `_PROJECT_ID` `_STORAGE_BUCKET` `_MESSAGING_SENDER_ID` `_APP_ID` | optional | Firebase web config for push |
| `NEXT_PUBLIC_FIREBASE_VAPID_KEY` | optional | web-push subscription |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | optional | server-side push — the whole JSON on one line (Vercel) or a file path (local) |
| `RAZORPAY_KEY_ID` `RAZORPAY_KEY_SECRET` `RAZORPAY_WEBHOOK_SECRET` `NEXT_PUBLIC_RAZORPAY_KEY_ID` | optional | Razorpay payments — hidden while empty. **Manual UPI needs no keys** |
| `SMTP_HOST` `SMTP_PORT` `SMTP_USER` `SMTP_PASS` `SMTP_FROM` | optional | invite + receipt email (Gmail needs an app password) |
| `RATE_LIMIT_API_IP_PER_MIN` (600) `RATE_LIMIT_API_USER_PER_MIN` (120) `RATE_LIMIT_AUTH_IP_PER_MIN` (300) | optional | rate limits — read in middleware, so a change needs a redeploy |
| `UPSTASH_REDIS_REST_URL` `UPSTASH_REDIS_REST_TOKEN` | optional | shared rate-limit store; without it the limiter is in memory per instance |

A `NEXT_PUBLIC_*` value is baked in at build time — redeploy after changing one.
Never commit a key: `.env*` is git-ignored, only `.env.example` is tracked.

## Scripts (inside `alumnlink/`)

| Script | What it does |
|---|---|
| `npm run dev` | dev server — http://localhost:3000 |
| `npm run build` / `npm start` | production build / start (respects `$PORT`) |
| `npm run lint` | ESLint (next/core-web-vitals + TypeScript, no `any`, no `dangerouslySetInnerHTML`) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test:unit` | the 33 unit tests (node:test) |
| `node scripts/gen-file-map.mjs` | regenerate `docs/FILE_MAP.md` from the file headers |

The app builds with an empty `.env.local`; a missing optional key only hides that feature.

## Docs

| File | What is in it |
|---|---|
| [`alumnlink/docs/SETUP.md`](alumnlink/docs/SETUP.md) | owner setup: Supabase, Google login, migrations, first super admin, FCM, payments, SMTP, Vercel, MFA, backups, staging |
| [`alumnlink/docs/ARCHITECTURE.md`](alumnlink/docs/ARCHITECTURE.md) | how the app works — plain language (report / viva) |
| [`alumnlink/docs/ROUTES.md`](alumnlink/docs/ROUTES.md) | every route and who can open it |
| [`alumnlink/docs/CONTROL_FLOW.md`](alumnlink/docs/CONTROL_FLOW.md) | each flow: user action → file → table/policy → result |
| [`alumnlink/docs/FILE_MAP.md`](alumnlink/docs/FILE_MAP.md) | every file in the app, generated from the file headers |
| [`alumnlink/docs/DEMO_DAY_RUNBOOK.md`](alumnlink/docs/DEMO_DAY_RUNBOOK.md) | the demo checklist and what to do when something breaks |
| [`alumnlink/docs/PERF_BASELINE.md`](alumnlink/docs/PERF_BASELINE.md) | measured query timings on seeded data |
| [`alumnlink/docs/FIX_LOG.md`](alumnlink/docs/FIX_LOG.md) | every fix, phase by phase, with the reason |

## Tests

```bash
cd alumnlink
npm run typecheck && npm run lint && npm run test:unit     # 33 unit tests
```

The SQL/RLS tests (`alumnlink/supabase/tests/*.sql`) run on a plain Postgres with the Supabase stub:
`alumnlink/supabase/.local-stub.sql` → every migration → `seed.sql` → every test file.

## Deploy

Vercel — Root Directory `alumnlink`, Framework Next.js, build `npm run build`, start `npm start`,
health check `/api/health`. `vercel.json` pins the function region to `bom1` (Mumbai).
Render also works (Node 22 web service, build `npm install && npm run build`, start `npm start`).
