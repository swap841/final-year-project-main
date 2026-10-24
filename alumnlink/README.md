# AlumnLink

Verified alumni / student networking for Indian universities and colleges. Next.js 15 (App Router) + Supabase (Postgres, Auth with Google, RLS, Realtime, Storage) + Firebase Cloud Messaging (push only) + Razorpay / manual UPI donations + SMTP email.

## Setup
```bash
cd alumnlink
yarn install
cp .env.example .env.local   # fill values — see docs/MANUAL_STEPS.md
yarn dev                     # http://localhost:3000
```
Run the SQL in `supabase/migrations/001…005` (Supabase SQL editor, in order), optionally `supabase/seed.sql`, then insert your first SUPER_ADMIN invite (docs/MANUAL_STEPS.md step 6).

## Scripts
| Script | What it does |
|---|---|
| `yarn dev` | Dev server |
| `yarn build` / `yarn start` | Production build / start (respects `$PORT`) |
| `yarn lint` | ESLint (next/core-web-vitals + TS, no `any`, no `dangerouslySetInnerHTML`) |
| `yarn typecheck` | `tsc --noEmit` |
| `node scripts/gen-file-map.mjs` | Regenerate `docs/FILE_MAP.md` from file headers |

The app builds with an empty `.env.local`; missing keys produce clear runtime errors and unconfigured gateways/push/email are simply hidden or skipped.

## Deploy on Render (free web service)
- Root directory: `alumnlink` · Runtime: Node (22)
- Build: `yarn install --frozen-lockfile && yarn build` (npm alternative: `npm install && npm run build`)
- Start: `yarn start`
- Health check path: `/api/health` (no DB call)
- Environment: every key in `.env.example`; `NEXT_PUBLIC_APP_URL` = your Render URL; `FIREBASE_SERVICE_ACCOUNT_JSON` as single-line JSON.

## Docs
`docs/MANUAL_STEPS.md` (owner click-paths) · `docs/ROUTES.md` · `docs/CONTROL_FLOW.md` · `docs/FILE_MAP.md` · `docs/DECISIONS.md` · `docs/DESIGN_MAP.md` · `PROGRESS.md`
