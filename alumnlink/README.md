# AlumnLink

Verified alumni / student networking for Indian universities and colleges. Next.js 15 (App Router) + Supabase (Postgres, Auth with Google, RLS, Realtime, Storage) + Firebase Cloud Messaging (push only) + Razorpay / manual UPI donations + SMTP email.

## Setup
```bash
cd alumnlink
yarn install
cp .env.example .env.local   # fill values — see docs/MANUAL_STEPS.md
yarn dev                     # http://localhost:3000
```
Run every file in `supabase/migrations/` in order (001 … 020) in the Supabase SQL editor, optionally `supabase/seed.sql`, then insert your first SUPER_ADMIN invite (docs/MANUAL_STEPS.md step 6). Each migration has a rollback in `supabase/rollbacks/` and a SQL test in `supabase/tests/`.

## Scripts
| Script | What it does |
|---|---|
| `yarn dev` | Dev server |
| `yarn build` / `yarn start` | Production build / start (respects `$PORT`) |
| `yarn lint` | ESLint (next/core-web-vitals + TS, no `any`, no `dangerouslySetInnerHTML`) |
| `yarn typecheck` | `tsc --noEmit` |
| `npm run test:unit` | Unit tests (node:test) — compiles `tests/unit` with `tsc -p tsconfig.test.json` then runs node's test runner |
| `node scripts/gen-file-map.mjs` | Regenerate `docs/FILE_MAP.md` from file headers |

The app builds with an empty `.env.local`; missing keys produce clear runtime errors and unconfigured gateways/push/email are simply hidden or skipped.

## Deploy on Vercel
- Root directory: `alumnlink` · Framework: Next.js · Build: `npm run build` · Start: `npm start`
- Health check path: `/api/health` (checks the database too)
- Environment: every key in `.env.example`; `APP_URL` = your Vercel URL exactly; `FIREBASE_SERVICE_ACCOUNT_JSON` as single-line JSON.
- `vercel.json` pins the function region to `bom1` (Mumbai) — change it if your Supabase project is elsewhere.
- Render also works (Node 22 web service, build `npm install && npm run build`, start `npm start`).

## Run in Docker (optional — not required for Vercel)
```bash
docker build -t alumnlink \
  --build-arg NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co \
  --build-arg NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key> .
docker run -p 3000:3000 --env-file .env.production alumnlink
```
The image is built from Next.js `output: 'standalone'` (see `Dockerfile`). `NEXT_PUBLIC_*` values are
baked in at build time; every secret is read at run time from the environment.

## Docs
`docs/ARCHITECTURE.md` (how the app works — plain language) · `docs/MANUAL_STEPS.md` (owner click-paths) · `docs/ROUTES.md` · `docs/CONTROL_FLOW.md` · `docs/FILE_MAP.md` · `docs/DECISIONS.md` · `docs/DESIGN_MAP.md` · `docs/MFA.md` · `docs/PERF_BASELINE.md` · `docs/DEMO_DAY_RUNBOOK.md` · `docs/BACKUP.md` · `docs/STAGING.md` · `docs/PRD.md` (original brief, historical) · the repo root `FIX_LOG.md` (every fix, phase by phase)
