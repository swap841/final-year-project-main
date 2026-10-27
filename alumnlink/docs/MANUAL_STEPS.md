# MANUAL STEPS (owner)

Do these once, in order. Nothing secret ever goes into git.

1. **Supabase keys** — Supabase dashboard → your project → Project Settings → API → copy `anon public` into `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `service_role` into `SUPABASE_SERVICE_ROLE_KEY` (in `.env.local` locally and in Render → Environment).
2. **Google provider** — Supabase → Authentication → Sign In / Providers → Google → Enable → paste Google Client ID + Client Secret → Save. (Never put these in the repo.)
3. **URL configuration** — Supabase → Authentication → URL Configuration → Site URL = your app URL (`https://alumnlink.vercel.app`); Redirect URLs → add `http://localhost:3000/**` and `https://alumnlink.vercel.app/**`. Without the Vercel entry Supabase ignores `redirectTo` and falls back to the Site URL, which breaks the *first* Google sign-in.
4. **Google Cloud** — console.cloud.google.com → APIs & Services → Credentials → Create credentials → OAuth client ID → Web application → Authorized JavaScript origins: `http://localhost:3000`, your production URL → Authorized redirect URI: `https://brswoxxnmbseiissjsie.supabase.co/auth/v1/callback` → Create → copy ID/secret into step 2. Also fill the OAuth consent screen (app name, support email).
5. **Run migrations** — Supabase → SQL Editor → New query → paste and run, one at a time: `supabase/migrations/001_schema.sql` … `011_dm_scope_and_message_delete.sql` (all files in order; 010 and 011 are required for mentorship + role-aware DMs and message delete). Optional demo data: `supabase/seed.sql`. Verify: Storage shows 4 buckets (`verification-docs` private); Database → Publications → `supabase_realtime` lists messages, notifications, connections, verification_requests, posts, post_likes, post_comments.
6. **First Super Admin** — SQL Editor, replace the email with the Google account you will log in with, run:
   ```sql
   insert into public.invites (email, role, expires_at)
   values (lower('you@gmail.com'), 'SUPER_ADMIN', now() + interval '30 days');
   ```
   Then open the app → Sign in with that Google account → you land on `/super-admin/stats`. (If you had already signed in before running it, open `/invite/<token>`: `select token from invites where role='SUPER_ADMIN';`.)
7. **FCM VAPID key** — Firebase console → project `alumni-data-26c5f` → Project settings (gear) → Cloud Messaging → Web configuration → Web Push certificates → Generate key pair → copy into `NEXT_PUBLIC_FIREBASE_VAPID_KEY`.
8. **FCM service account** — Firebase console → Project settings → Service accounts → Generate new private key → on Render paste the whole JSON on one line into `FIREBASE_SERVICE_ACCOUNT_JSON`; locally you may instead save it as `firebase-service-account.json` (git-ignored) and set `FIREBASE_SERVICE_ACCOUNT_JSON=./firebase-service-account.json`.
9. **Razorpay** — dashboard.razorpay.com → Account & Settings → API Keys → Generate Test Key → set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `NEXT_PUBLIC_RAZORPAY_KEY_ID` (same key id). Then Account & Settings → Webhooks → Add New Webhook → URL `{APP_URL}/api/payments/webhook/razorpay`, secret = any strong random string (also put it in `RAZORPAY_WEBHOOK_SECRET`), events `payment.captured` and `payment.failed`. Manual UPI needs no keys: each College Admin enters the college UPI ID on `/college-admin/donations`.
10. **SMTP (your new mailbox)** — Gmail: myaccount.google.com → Security → 2-Step Verification ON → App passwords → create "AlumnLink" → copy the 16-character password into `SMTP_PASS`; `SMTP_USER` = the Gmail address; `SMTP_FROM="AlumnLink <that-address@gmail.com>"`; keep `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`.
11. **Deploy** — Vercel (already used): import the repo, root directory `alumnlink`, framework Next.js, build `npm run build`. Add every key from `.env.example` in Project → Settings → Environment Variables and set `NEXT_PUBLIC_APP_URL=https://alumnlink.vercel.app`. Any `NEXT_PUBLIC_*` change needs a redeploy to take effect. For `FIREBASE_SERVICE_ACCOUNT_JSON` paste the **whole service-account JSON on one line** (a file path cannot work on Vercel). (Render also works: Web Service, build `npm ci && npm run build`, start `npm run start`, health check `/api/health`.)

    **Push notification checklist** (repeat after each env/deploy change):
    a. Vercel logs show no `[fcm] FIREBASE_SERVICE_ACCOUNT_JSON is empty/invalid`; if they do, fix the env and redeploy.
    b. In the browser: DevTools → Application → Service workers shows `firebase-messaging-sw.js` activated; `Notification.permission === 'granted'` in the console.
    c. Click the bell icon → "Enable push notifications" once per device (permission cannot be requested on page load).
    d. Firestore/`fcm_tokens` has a row for your user; send a test push and check Vercel logs for `[fcm] … failed` lines.
    e. iPhone: iOS 16.4+, open the site in **Safari** → Share → **Add to Home Screen**, then enable notifications from the installed app (web push does not work in an iOS browser tab).
12. **Optional testimonial** — SQL: `insert into platform_settings(key, value) values ('landing_testimonial', '{"quote":"…","name":"…","role":"…"}');`
