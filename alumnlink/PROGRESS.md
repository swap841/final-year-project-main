# PROGRESS

Date: 2026-10-19. Scope chosen by owner: Next.js + Supabase code only, core first, Razorpay, own SMTP mailbox.

| Phase | Status | Notes |
|---|---|---|
| 0 Init & foundation | ✅ | Next 15, TS strict, Tailwind tokens, env, 3 Supabase clients, middleware, rate-limit, url-safety, sanitize, validators, permissions, `/api/health`. Stitch export not found (DECISIONS #6). |
| 1 Database | ✅ | 001–005 + seed. Validated on Postgres 15 with a Supabase stub + RLS smoke test (`supabase/.local-rls-test.sql`): invite auto-attach, no self role insert, cross-college isolation, applicant cannot self-approve, forced PENDING, conversation RPC, anon sees counts only — all pass. |
| 2 UI primitives & shell | ✅ | button, card, badge, input/textarea/select/field, modal + confirm, display (avatar, skeleton, empty, stat, header), table + pagination, tabs, file-upload, toast, AppShell/Sidebar/MobileNav/TopBar/NotificationBell. `/_kit` not created. |
| 3 Landing | ✅ | 3D hero (lazy, SVG fallback), live stats, how it works, bento, DB testimonial, CTA, navbar, footer, OG metadata, `/api/stats`. |
| 4 Auth & onboarding | ✅ | Google login, callback, signout, role-select, 3-step verify, pending (realtime + poll), invites create/accept/revoke + email. |
| 5 Super admin | ✅ | universities, invite, stats + audit log, gateways. Feature-flag settings page: deferred. |
| 6 University admin | ✅ | colleges, invite, stats. |
| 7 College admin | ✅ | departments, invite, staff, jobs/events approval, donations (+UPI config, confirmations, CSV), stats. Announcements UI: deferred. |
| 8 Faculty | ✅ | verification queue + detail (signed URL), students/alumni with filters + CSV. Announcements/new: deferred. |
| 9 TPO | ✅ | job approvals + detail, placement stats. |
| 10 Student | ✅ | dashboard, feed (post/like/comment, live), mentorship (find mentors, requests), directory, profile view/edit + privacy, connections, messaging, jobs, events, notifications, settings. |
| 11 Alumni | ✅ | jobs/new + mine, donations, mentor profile + accept/decline requests (mentee cap), chat with mentees. |
| 12 Payments | ✅ (partial) | Razorpay + manual UPI adapters, create-order, verify, webhook (idempotent), manual-confirm, receipts. Cashfree/PayU/Stripe adapters: deferred. |
| 13 FCM | ✅ | SW, client token registration, firebase-admin sender with pruning, notify() used by every notifying action. |
| 14 Hardening | ✅ | CSP/HSTS headers, origin checks, zod `.strict()`, no `any`/`dangerouslySetInnerHTML`/TODO in `src/`, docs. |

## Acceptance checklist
- [x] `yarn typecheck`, `yarn lint`, `yarn build` pass with the empty `.env.local`
- [x] No `TODO`, `any`, `dangerouslySetInnerHTML`, secret logging, or mock arrays in `src/`
- [x] RLS on every table; no self-referencing policy; no client INSERT on `user_roles`, `donations`, `conversations`
- [x] Header block on every source file
- [x] `docs/CONTROL_FLOW.md` covers the 12 flows (feed flow documents the deferred UI)
- [x] Landing renders all 8 sections; stats from `public_stats()`
- [x] Role gating in middleware + server
- [x] Verification, invite, connection, messaging, job, event, donation flows wired end to end
- [x] Feed and mentorship flows — UI + 006_feed_mentorship.sql; RLS verified locally (supabase/.local-feed-test.sql)
- [ ] All five payment adapters — 2 of 5 (Razorpay, manual UPI); unconfigured ones hidden
- [x] FCM register/send complete; service worker present
- [~] 375px layout — mobile-first classes, bottom nav + drawer; not visually verified in a real browser against live Supabase data
- Not verified: live Google login, Realtime, Storage, Razorpay and SMTP against real credentials (none were provided).
