# Setup (owner) — everything you click in the dashboards

Do these once, in order. Nothing secret ever goes into git — keys live in `.env.local` (your PC) and in
Vercel → Settings → Environment Variables (production).

## 1. Supabase keys
Supabase → your project → **Project Settings → API**:
- `anon public` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `service_role` → `SUPABASE_SERVICE_ROLE_KEY` (secret — server only, never in a `NEXT_PUBLIC_*` var)

## 2. Google sign-in (Supabase)
Supabase → **Authentication → Sign In / Providers → Google** → Enable → paste the Google Client ID and
Client Secret (from step 4) → Save.

## 3. URL configuration (Supabase)
Supabase → **Authentication → URL Configuration**:
- Site URL = your app URL (`https://alumnlink.vercel.app`)
- Redirect URLs → add `http://localhost:3000/**` and `https://alumnlink.vercel.app/**`

Without the Vercel entry Supabase ignores `redirectTo` and falls back to the Site URL — the first
Google sign-in breaks.

## 4. Google Cloud (OAuth client)
console.cloud.google.com → APIs & Services → Credentials → Create credentials → OAuth client ID →
Web application:
- Authorized JavaScript origins: `http://localhost:3000`, your production URL
- Authorized redirect URI: `https://<your-project>.supabase.co/auth/v1/callback`

Copy the ID and secret into step 2. Also fill the OAuth consent screen (app name, support email).

## 5. Run the migrations (SQL editor)
Supabase → **SQL Editor** → New query → paste and run **every file in `supabase/migrations/` in order**,
`001_schema.sql` … `020_fuzzy_search.sql` (020 is the latest). Each migration has a rollback in
`supabase/rollbacks/` and a SQL test in `supabase/tests/`.

Optional demo data: `supabase/seed.sql`.

Check afterwards: Storage shows 4 buckets (`verification-docs` private); Database → Publications →
`supabase_realtime` lists messages, notifications, connections, verification_requests, posts,
post_likes, post_comments.

## 6. First super admin
SQL Editor — replace the email with the Google account you will sign in with:

```sql
insert into public.invites (email, role, expires_at)
values (lower('you@gmail.com'), 'SUPER_ADMIN', now() + interval '30 days');
```

Then open the app → Sign in with that Google account → you land on `/super-admin/stats`.
(If you had already signed in before running it, open `/invite/<token>`:
`select token from invites where role = 'SUPER_ADMIN';`.)

## 7. Push notifications (FCM — push only, no Firebase Auth)
- **VAPID key** — Firebase console → project → Project settings → Cloud Messaging → Web configuration →
  Web Push certificates → Generate key pair → `NEXT_PUBLIC_FIREBASE_VAPID_KEY`.
- **Service account** — Firebase console → Project settings → Service accounts → Generate new private
  key → on Vercel paste the whole JSON **on one line** into `FIREBASE_SERVICE_ACCOUNT_JSON`. Locally you
  may instead save it as `firebase-service-account.json` (git-ignored) and set
  `FIREBASE_SERVICE_ACCOUNT_JSON=./firebase-service-account.json`.

Push checklist after each env/deploy change:
a. Vercel logs show no `[fcm] FIREBASE_SERVICE_ACCOUNT_JSON is empty/invalid`.
b. DevTools → Application → Service workers shows `firebase-messaging-sw.js` activated;
   `Notification.permission === 'granted'` in the console.
c. Click the bell → "Enable push notifications" once per device (permission cannot be asked on load).
d. `fcm_tokens` has a row for your user; a test push shows no `[fcm] … failed` line in the logs.
e. iPhone: iOS 16.4+, open the site in Safari → Share → Add to Home Screen, then enable notifications
   from the installed app (web push does not work in an iOS browser tab).

## 8. Payments
- **Manual UPI (default, zero fees, no keys):** each College Admin enters the college's UPI ID on
  `/college-admin/donations`. The donor sees the UPI ID + a `upi://pay` link + a reference, pays, and
  enters the UTR; the college admin confirms it. That is the demo path — no Razorpay account needed.
- **Razorpay (optional):** dashboard.razorpay.com → Account & Settings → API Keys → Generate Test Key →
  set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`. Then
  Account & Settings → Webhooks → Add New Webhook → URL `{APP_URL}/api/payments/webhook/razorpay`,
  secret = any strong random string (also in `RAZORPAY_WEBHOOK_SECRET`), events `payment.captured` and
  `payment.failed`. A gateway is "enabled" only when its keys exist; without keys the card is hidden.
- Donation amounts: ₹1 minimum, ₹5,00,000 maximum.

## 9. Email (SMTP)
Gmail: myaccount.google.com → Security → 2-Step Verification ON → App passwords → create "AlumnLink" →
copy the 16-character password into `SMTP_PASS`; `SMTP_USER` = the Gmail address;
`SMTP_FROM="AlumnLink <that-address@gmail.com>"`; keep `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`.
Without SMTP, invites still work — the admin gets a "Copy invite link" button.

## 10. Deploy (Vercel)
Import the repo, **Root Directory = `alumnlink`**, Framework = Next.js, Build = `npm run build`,
Start = `npm start`. Add every key from `.env.example` in Project → Settings → Environment Variables and
set `APP_URL=https://alumnlink.vercel.app` **exactly** (no trailing slash — the origin check compares
against it). A `NEXT_PUBLIC_*` change needs a redeploy to take effect.

- `vercel.json` pins the function region to `bom1` (Mumbai) — change it if your Supabase project is
  elsewhere.
- Health check path: `/api/health` (checks the database too).
- Render also works (Node 22 web service, build `npm ci && npm run build`, start `npm start`).
- Docker: `Dockerfile` + `output: 'standalone'` (optional, not needed for Vercel).

## 11. Optional settings
- **Landing testimonial** —
  `insert into platform_settings(key, value) values ('landing_testimonial', '{"quote":"…","name":"…","role":"…"}');`
- **Rate limits** — `RATE_LIMIT_API_IP_PER_MIN` (600), `RATE_LIMIT_API_USER_PER_MIN` (120),
  `RATE_LIMIT_AUTH_IP_PER_MIN` (300). Read in middleware (Edge) → a change needs a redeploy.
- **Shared rate-limit store** — `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` (free tier). Without
  them the limiter stays in memory (per instance) and falls back to memory if Redis is down.
- **Legal pages** — super admin → `/super-admin/content` (About us, Terms, Privacy policy).

## 12. Two-factor authentication (TOTP) for admin roles — off by default

When the flag is on, a session holding `SUPER_ADMIN`, `UNIV_ADMIN` or `COLLEGE_ADMIN` must be **aal2**
(completed a TOTP code) before it can do anything an admin can do. Faculty, TPO, students and alumni are
never gated. Three layers enforce it: middleware (redirect to `/mfa`), `requireRole()` (throws
`PermissionError`) and the RLS helpers in migration 017.

**Turn it on:**
1. Migration 017 is applied (step 5).
2. Sign in as SUPER_ADMIN → Settings → Two-factor authentication → Set up → scan the QR with Google
   Authenticator / Authy → enter the 6-digit code (the session becomes aal2).
3. Switch the flag on:
   ```sql
   insert into public.platform_settings (key, value) values ('mfa_enforcement', 'true'::jsonb)
   on conflict (key) do update set value = 'true'::jsonb;
   ```
4. Enrol the other admin accounts (they are redirected to `/mfa` on their next request).

**Kill switch (off):**
```sql
update public.platform_settings set value = 'false'::jsonb where key = 'mfa_enforcement';
```

**Admin lost the phone (there are no recovery codes):**
1. `select id, email from auth.users where email = 'person@college.edu';`
2. `delete from auth.mfa_factors where user_id = '<user-uuid>';`
3. They sign in again and re-enrol at `/mfa`.
4. If the whole admin team is locked out, use the kill switch first, then re-enrol.

Verified by `supabase/tests/017_mfa_enforcement.sql`. Not verified in a browser: the real Supabase TOTP
enrol/verify round trip (needs MFA enabled in Supabase Auth → Multi-Factor Authentication → TOTP).

## 13. Backups and restore

| What | Where | How often |
|---|---|---|
| Postgres (tables, RLS, functions) | Supabase → Project Settings → Database → Backups | Daily (plan-dependent; PITR if enabled) |
| Storage files (avatars, post-images, event-banners, verification-docs) | Supabase → Storage | **not** in DB backups — copy separately |
| Environment variables | Vercel → Environment (and `.env.local`) | manual — keep a copy in a password manager |
| Code | GitHub | every commit |

**Restore into staging (once, then monthly):** never test a restore on production. Supabase → Backups →
restore into a new project → copy the Storage buckets → point the staging service at it → run every
migration newer than the snapshot → sign in and open `/directory`, `/dashboard`, `/feed`, `/jobs` and a
donation page.

**Restore to production (emergency, owner's call):** Supabase → Backups → Restore (replaces the current
database) → tell users if data is lost → check `/api/health` and `/api/stats`.

**Migration order:** filename order, once each — `001 … 020`. Never edit a migration that has already
run; add the next number with a rollback in `supabase/rollbacks/` and a test in `supabase/tests/`.

## 14. Staging environment (a second, disposable copy)

1. Create a new Supabase project `alumnlink-staging`.
2. Apply `supabase/migrations/001…020` in order in the SQL editor, then `supabase/seed.sql`.
   (`supabase/.local-stub.sql` is NOT needed there — real Supabase has the auth schema.)
3. Create a Render web service from the same repo, root directory `alumnlink`, copy every env var from
   production but change `APP_URL` and the Supabase keys to the staging project.
4. Supabase → Authentication → URL Configuration: add the staging URL to the redirect allow-list.
5. Add a GitHub repository variable `APP_URL` = staging URL so the `live` CI job runs the pytest suite
   against staging.
6. Every new migration: apply it on staging first, run its SQL test, then apply to production.

Keep the production service-role key out of staging and the staging key out of production.
