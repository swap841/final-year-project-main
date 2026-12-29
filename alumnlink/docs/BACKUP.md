# Backup and restore

Owner checklist — the code cannot do these; they are clicked in the Supabase dashboard.

## What is backed up

| What | Where | How often |
|---|---|---|
| Postgres database (all tables, RLS policies, functions) | Supabase → Project Settings → Database → Backups | Daily (plan-dependent; PITR if enabled) |
| Storage files (avatars, post-images, event-banners, verification-docs) | Supabase → Storage | Not included in DB backups — copy separately |
| Environment variables | Render → Environment (and `.env.local` on the owner's PC) | Manual — keep a copy in a password manager |
| Code | GitHub `swap841/final-year-project-main` | Every commit |

## Restore into staging (do this once, then monthly)

1. Open the staging Supabase project → SQL editor. (Never test a restore on production.)
2. Database → Backups → restore the latest backup into a new project, or download the backup and run `psql` on it.
3. Copy the Storage buckets from production: Supabase → Storage → download each bucket folder.
4. Point the staging Render service at the restored project (its env vars).
5. Run the migrations the restored database does not have yet, in order:
   every file in `supabase/migrations/` whose number is higher than the restored database has.
6. Sign in on staging, open /directory, /dashboard, /feed, /jobs and one donation page. Record the time it took.

## Restore to production (only in an emergency, owner's call)

1. Supabase → Backups → Restore. This replaces the current database.
2. Tell users (push notification or announcement) if data since the backup is lost.
3. Check `/api/health` and `/api/stats` after the restore.

## Migration order

Migrations are applied in filename order, once each: `001 … 020` (020_fuzzy_search.sql is the latest).
Never edit a migration that has already run — add the next number.
