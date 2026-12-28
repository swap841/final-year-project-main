# Fix waves — what is done in the repo and what is left for the owner

## Wave 0 — SECURE + backups

| Item | State | Where |
|---|---|---|
| AL-01 directory anon leak | done in code + migration 012 | `supabase/migrations/012_security_fixes.sql`, `(public)/directory/page.tsx` |
| AL-02 directory_search precedence | done in migration 012 | same |
| AL-09 students/alumni college pin | done in migration 012 (trigger) | same |
| AL-14 audit_logs append-only | done in migration 012 (trigger) | same |
| AL-03 /api/stats 503 + log | done | `api/stats/route.ts`, `queries/stats.ts` |
| AL-04 /api/health DB check | done | `api/health/route.ts` |
| AL-05 rate limit every /api route | done (in-memory) | `middleware.ts`, `lib/rate-limit.ts` |
| AL-06 CSP nonce | done | `lib/csp.ts`, `middleware.ts`, `next.config.mjs` |
| AL-07 CI | done | `.github/workflows/ci.yml` |
| AL-10 outbound timeouts | done | `lib/timeout.ts`, mailer, fcm-admin, razorpay |
| AL-12 webhook JSON guard | done | `api/payments/webhook/[provider]/route.ts` |
| AL-11 structured logs | done (JSON lines); Sentry / uptime alert still owner's account | `lib/log.ts` |
| 0.1 backups | owner: Supabase → Database → Backups | `docs/BACKUP.md` |
| 0.2 staging | owner: new Supabase project + Render service | `docs/STAGING.md` |
| 0.10 admin 2FA | owner: Supabase Auth → MFA (TOTP) | — |
| 0.12 signed-in devices | not built yet | — |
| 0.15 Dependabot | done | `.github/dependabot.yml` |

## Wave 1 — FAST

| Item | State | Where |
|---|---|---|
| Migration 013 indexes | done | `supabase/migrations/013_performance_indexes.sql` |
| Debounced directory search | done | `components/directory/DirectorySearch.tsx` |
| Route skeletons | done (feed, messages, notifications, directory) | `**/loading.tsx` |
| Cached public stats (60 s) | done | `lib/supabase/queries/stats.ts` |
| Compression + immutable asset cache headers | done | `next.config.mjs` |
| Structured log timing | partial (health returns ms) | — |
| Redis / Upstash rate-limit store | owner: create Upstash DB, then wire env | — |
| CDN | owner: Cloudflare in front of Render | — |
| next/image avatars + WebP on upload | done | `components/ui/display.tsx`, `components/ui/file-upload.tsx`, `next.config.mjs` |
| Optimistic UI (post like) | done | `components/feed/PostCard.tsx` |
| Cursor pagination on messages/notifications | notifications paged; inbox is small, not paged | `notifications/page.tsx` |
| Integration tests for payment flow | not built yet | — |
| Test + deploy checklist | done | `docs/TEST_AND_DEPLOY.md` |

## After cloning

1. `cd alumnlink && yarn install` (or `npm install`), copy `.env.example` → `.env.local`, fill keys.
2. Run migrations in order: 001…011 (already applied on the current DB), then `012_security_fixes.sql` and `013_performance_indexes.sql`.
3. `yarn typecheck && yarn lint && yarn build`.
4. Follow `docs/BACKUP.md` and `docs/STAGING.md` for the dashboard steps.
