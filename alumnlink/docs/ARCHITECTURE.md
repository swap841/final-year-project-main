# AlumnLink — how it works (a plain-language map)

Written for the project report / viva. One page, no jargon. Setup steps: `docs/SETUP.md`.

## The whole app in one picture

```
Browser (React pages from Next.js)
   │
   ▼
Next.js app on Vercel        ← pages, API routes, server actions
   │
   ▼
Supabase                      ← login (Google), PostgreSQL database, file storage, realtime
   │
   ├── Firebase Cloud Messaging   (push notifications only)
   ├── Razorpay                   (donations — optional, hidden when not configured)
   └── Gmail SMTP                 (invite + receipt emails — optional)
```

Five pieces. The database and the login are the same service (Supabase), so there is no separate
auth server to run.

## What happens when you open a page

1. The request hits `src/middleware.ts` first. It adds a security header (CSP), checks the rate limit,
   refreshes the login cookie, and asks: is this page public? is the user logged in? does their role
   allow this folder? is their account verified?
2. If allowed, Next.js runs the page (`src/app/.../page.tsx`). The page is a server component: it asks
   Supabase for data with the logged-in user's cookie, so the database's own rules (RLS) apply.
3. The page renders HTML; small client components (forms, chat, the notification bell) become
   interactive in the browser.
4. A form submits a **server action** (`src/lib/actions/*.ts`) or calls an **API route**
   (`src/app/api/**/route.ts`). Both re-check the user on the server and validate input with zod
   before touching the database.

## Login, in three sentences

Click "Sign in" → Supabase sends you to Google → Google sends you back to `/auth/callback`, where
Supabase swaps the code for a session cookie. A database trigger (`handle_new_user`) creates the
`public.users` row. A first-time student then picks their college and uploads an ID; a faculty member
approves it, and only then can they use the college pages.

## Who can do what — three locks, not one

| Layer | File | What it checks |
|---|---|---|
| Middleware | `src/middleware.ts` | route prefix → role (e.g. `/super-admin/*` needs SUPER_ADMIN), verified members only |
| Server | `src/lib/permissions.ts` | `requireUser()` / `requireRole(['FACULTY'], { collegeId })` inside every page, action and API route |
| Database | `supabase/migrations/003_rls.sql` (+ 016, 017) | Row Level Security: a user can only read/write rows their college and role allow |

If one layer is forgotten the next one still blocks it. The service-role key (which bypasses RLS)
lives in a `server-only` file and is only used **after** a `requireRole()` check.

## Where the code lives

| Folder | What is in it |
|---|---|
| `src/app/(public)/` | landing, login, directory, jobs, events, invite |
| `src/app/(app)/` | everything after login — feed, messages, mentorship, profile + 6 admin folders |
| `src/app/api/` | 11 small JSON endpoints (invites, payments, fcm, notifications, health, stats) |
| `src/lib/actions/` | server actions — the "write" operations, one file per area |
| `src/lib/` | helpers: permissions, validation (zod), rate limit, mail, payments, logging |
| `src/components/` | UI building blocks (`ui/` = button, input, card…) and feature components |
| `supabase/migrations/` | 20 numbered SQL files — the database history, applied in order (tests in `supabase/tests/`, rollbacks in `supabase/rollbacks/`) |

Every source file starts with a header comment (what it does, who calls it, what it calls).

## The database in one paragraph

29 tables. `institutions` (university → college) → `user_roles` (one row per role, with the college)
→ the rest hang off a college: students, alumni, verification_requests, posts, jobs, events,
conversations/messages, donations, notifications. Every table has RLS on. Small SQL helper functions
(`is_verified()`, `my_college_ids()`, `has_role_in_college()`) are used inside the policies so the
rules stay readable.

## What is deliberately NOT here

No Redis by default (the rate limiter is in memory; an Upstash Redis can be switched on with two env
vars), no queue, no Kubernetes, no microservices, no second database. One Next.js app, one Supabase
project, one Vercel deployment. That is enough for a college of 2,000 students and it is easy to
explain.

## If you ever outgrow this (not now)

- **More traffic** → the same code runs as a container: `Dockerfile` + `output: 'standalone'`.
- **Shared rate limits** → set `UPSTASH_REDIS_REST_URL` / `_TOKEN` (already wired).
- **More reads** → add an index after an `explain analyze` shows a slow query (see `docs/PERF_BASELINE.md`).
- **Leaving Supabase** → the only hard couplings are Supabase Auth, `auth.uid()` inside the RLS
  policies, Storage and Realtime. Everything else is ordinary Next.js.
- **Everything else** (Kafka, replicas, multi-region) → not needed; do not build it.
