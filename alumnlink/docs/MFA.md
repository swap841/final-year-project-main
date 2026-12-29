# Two-factor authentication (TOTP) for admin roles

Phase 2 (AUD-03). **Off by default.** Nothing changes until the flag is set.

## What it does

When the flag is on, a session that holds an admin role (`SUPER_ADMIN`, `UNIV_ADMIN`, `COLLEGE_ADMIN`)
must be **aal2** — it must have completed a TOTP code from an authenticator app — before it can do
anything an admin can do. Faculty, TPO, students and alumni are never gated.

Three layers enforce the same rule:

| Layer | Where | What happens for an aal1 admin session |
|---|---|---|
| Middleware | `src/middleware.ts` | every page redirects to `/mfa` (that page is the only one it can open) |
| Server | `lib/permissions.ts#requireRole` (via `lib/mfa.ts`) | throws `PermissionError` → "Two-factor authentication is required for admin actions." |
| Database (RLS) | migration 017 — `is_super_admin()`, `has_role_in_college()`, `is_univ_admin_of()`, `is_univ_admin_of_college()` gain `AND (not mfa_required() OR has_mfa())` | every admin RLS policy returns false, so the rows are not readable or writable |

The flag is one row: `platform_settings.key = 'mfa_enforcement'`, `value = true` (jsonb).
Read by `public.mfa_required()` in SQL and by `lib/mfa.ts` (service role, cached 60 s) in the app.

## Turn it on

1. Apply migration 017 (SQL editor): `supabase/migrations/017_mfa_enforcement.sql`.
2. Sign in as the SUPER_ADMIN, open **Settings → Two-factor authentication → Set up two-factor**,
   scan the QR with Google Authenticator / Authy, enter the 6-digit code. The session becomes aal2.
3. Switch the flag on:
   ```sql
   insert into public.platform_settings (key, value) values ('mfa_enforcement', 'true'::jsonb)
   on conflict (key) do update set value = 'true'::jsonb;
   ```
4. Enrol the other admin accounts (they will be redirected to `/mfa` on their next request and can
   enrol there).

## Turn it off (the kill switch)

```sql
update public.platform_settings set value = 'false'::jsonb where key = 'mfa_enforcement';
```
(or `delete from public.platform_settings where key = 'mfa_enforcement';`)

The change is live immediately for the RLS helpers; the app-side flag is cached for at most 60 s
per instance.

## Account recovery — an admin lost the phone

There are no recovery codes in Supabase Auth's TOTP factor. The recovery path is an operator action:

1. Find the user id: `select id, email from auth.users where email = 'person@college.edu';`
2. Remove their factors (SQL editor, as the project owner):
   ```sql
   delete from auth.mfa_factors where user_id = '<user-uuid>';
   ```
   (Supabase dashboard → Authentication → Users shows the same user; the SQL above is the reliable path.)
3. They sign in again and re-enrol at `/mfa`.
4. If the whole admin team is locked out, use the kill switch above first, then re-enrol.

Never leave the kill switch off for long — it removes the second-factor requirement entirely.

## What the admin sees

- `/mfa` — "Set up two-factor" (QR + secret) or "Enter your code" when a factor already exists.
- `settings/account` has a "Two-factor authentication" card linking to `/mfa`.

## Verified

- `supabase/tests/017_mfa_enforcement.sql` (local Postgres 15): flag off → super admin with aal1 still
  super admin; flag on → aal1 admin helpers return false, aal2 pass; faculty with aal1 is not gated;
  flag off again → restored.
- `npm run typecheck`, `npm run lint` pass.
- Not verified in a browser: the actual Supabase TOTP enrol/verify round trip (needs the live project
  with MFA enabled in Supabase Auth → Authentication → Multi-Factor Authentication → TOTP).
