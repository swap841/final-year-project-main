# PRD — AlumnLink

> **Historical note.** This is the original build brief and build log from the first pass
> (2026-10-19). It describes the state at that time; the current state is in
> `docs/ARCHITECTURE.md` (how the app works), `docs/DECISIONS.md` and the repo-root `FIX_LOG.md`
> (every fix since). Where this file says "Render" the app is now deployed on Vercel, and
> "migrations 001–005" has grown to 001–020.

## Original problem statement
"MASTER BUILD PROMPT — AlumnLink (Next.js 15 + Supabase + FCM)": autonomous build of a verified alumni/student networking SaaS for Indian universities and colleges. Multi-tenant (SUPER_ADMIN → UNIV_ADMIN → COLLEGE_ADMIN → FACULTY/TPO; STUDENT/ALUMNI self-register via Google and are verified by faculty). Supabase is the source of truth (Postgres, Auth with Google, RLS, Realtime, Storage); Firebase is used only for FCM push; Nodemailer SMTP; payments through a single adapter (Razorpay, Cashfree, PayU, Stripe, manual UPI); hosted on Render; strict security hardening, file header convention, docs (FILE_MAP, CONTROL_FLOW, ROUTES, DECISIONS, MANUAL_STEPS), 14 build phases.

## User choices
- Write Next.js + Supabase code only (deliverable in `/app/alumnlink`, not previewable in this workspace)
- Scope: skipped → core first
- Sign-in: Supabase Google sign-in
- Payments: Razorpay
- Email: the owner's own new mailbox (SMTP)

## Architecture
Next.js 15 App Router (TS strict, Tailwind 3 tokens) · Supabase clients: browser / server (cookies) / admin (server-only) · SQL migrations 001–005 with SECURITY DEFINER helpers for RLS · middleware for session refresh, role gating and rate limiting · server actions + API routes, all checked with zod and requireRole · FCM through firebase-admin · Razorpay + manual-UPI adapters.

## Personas
Super admin (platform owner), university admin, college admin, faculty (verifier), TPO (placement officer), student, alumni.

## Implemented (2026-10-19)
- All Phase 0–4 foundation, landing page with the 3D hero, auth and onboarding with verification
- Admin panels for every role, invites (email or copy link), approvals, CSV exports, audit log
- Directory, profiles with privacy settings, connections, realtime messaging, jobs, events, notifications, FCM
- Donations: Razorpay (checkout, signature verify, idempotent webhook) and zero-fee manual UPI with admin confirmation, receipt emails
- typecheck, lint and build all pass with an empty env; migrations and RLS validated on local Postgres with a Supabase stub

## Implemented (2026-10-19, feed + mentorship)
- /feed: per-college feed, post / like / comment / delete (author or staff), live new-posts banner and live like & comment counts
- /mentorship: students find available mentors in their network and send requests (or withdraw them); alumni accept or decline, set a mentor profile and mentee limit, and chat with accepted mentees
- Migration 006_feed_mentorship.sql: likes and comments follow post visibility, mentorship insert/update rules, mentee-cap trigger, start_conversation allows accepted mentorships; verified locally with supabase/.local-feed-test.sql

## Implemented (2026-10-19, photo posts + mentor matching)
- Feed posts can carry one photo (post-images bucket, own-folder path enforced by DB check; photo removed when the post is deleted); text optional when a photo is attached
- Students save mentoring goals on /mentorship; mentor_matches RPC ranks mentors (+2 same branch, +1 per focus area matching a goal/branch); "Good match", "Same branch" and highlighted matching areas
- Migration 007_photo_posts_matching.sql; verified locally with supabase/.local-photo-match-test.sql

## Implemented (2026-10-19, dashboard mentor suggestions)
- Student dashboard shows "Mentors for you": top 3 mentor_matches not yet requested, with branch/area highlights and one-tap request; prompts to set goals when none saved

## Implemented (2026-10-19, cleanup)
- Removed unused starter template (frontend/, backend/, tests/, test_reports/, test_result.md, root yarn.lock); root README now points to alumnlink/; removed workspace references from docs/DECISIONS.md
- Audit: database NOT connected yet — Supabase URL + Firebase web config present; missing anon key, service-role key, migrations run, VAPID, service account, Razorpay keys, SMTP user/pass

## Implemented (2026-10-19, live connection)
- .env.local filled with the owner's Supabase URL/anon/service keys + Firebase web config; SMTP_USER set (SMTP_PASS still missing); VAPID left empty (value given was a GA ID); Firebase private key given was corrupted (line 17 has 65 chars) so FIREBASE_SERVICE_ACCOUNT_JSON left empty
- Live Supabase: migrations 001–005 already applied, 006 + 007 NOT applied yet; Google provider enabled; owner account iamswapnilbamane@gmail.com given SUPER_ADMIN role
- Landing, /login, /api/health, /api/stats return 200 against live Supabase; hero "Browse directory" button contrast fixed

## Implemented (2026-10-19, live DB reconciled)
- Firebase service account saved as alumnlink/firebase-service-account.json (git-ignored), FIREBASE_SERVICE_ACCOUNT_JSON points to it; credential verified
- Live Supabase (pooler aws-0-ap-south-1) had a different schema version (different policy names, missing helper functions). In one transaction: dropped old public + bucket storage policies, old duplicate triggers and conflicting functions; applied 002–007. Result: 69 public policies, RLS on every table, all app RPCs present; owner SUPER_ADMIN kept; anon sees only stats
- Extra live tables/columns (announcements, job_applications, payment_events etc.) left in place

## Implemented (2026-10-19, live preview)
- Root package.json: `npm run setup` / `npm run dev` from repo root
- Preview: production build on :3000 with NEXT_PUBLIC_APP_URL=preview URL + /root/preview-proxy.js forwarding :8001 → :3000 (temporary, stops on pod restart)
- Landing stats show "—" instead of NaN when a stat is missing
- "Demo user" report: no demo data in code or live DB (1 real user); demo names only in supabase/seed.sql and local test SQL

## Implemented (2026-10-19, sign-in fix)
- Middleware forwards any page URL with ?code= to /auth/callback (Supabase Site-URL fallback no longer breaks sign-in)
- /login "I am a" chooser (Student / Alumni / Faculty-TPO-Admin) with hints; chosen role prefilled on role-select (via ?next and al_role cookie fallback)
- Owner must set Supabase Site URL + Redirect URLs (localhost:3000/** and preview/Render URL)

## Implemented (2026-10-19, system hierarchy)
- Sign-out "Cross-origin request blocked" fixed: origin check accepts NEXT_PUBLIC_APP_URL or the request's own host; foreign origins still 403
- Hierarchy: Super Admin passes every check (all colleges, approvals, jobs/events auto-approved); University Admin acts as admin/faculty/TPO for its colleges (requireRole expansion + gates + RLS); College Admin posts jobs
- /super-admin/colleges (add colleges under any university); /super-admin/invite renamed "Add staff" (any role, any college); adding an existing account attaches the role immediately (accept_invite_for), else on first Google sign-in; link/email still available
- University-wide network (008_system_scope.sql): connect/message/directory rows/mentors/feed across all colleges of the same university; feed has "Whole university" view; applied to live DB; local test supabase/.local-scope-test.sql passes

## Backlog
- P1: Cashfree / PayU / Stripe adapters
- P2: Announcements UI, super-admin feature flags page, moderation queue; replicate the Stitch export once it is added to the project

## Next tasks
Owner follows docs/MANUAL_STEPS.md (keys, Google provider, migrations, first super admin, Render), then does a live end-to-end check.
