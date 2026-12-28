# Staging environment

A second, disposable copy of the app so migrations and risky changes are tested before production.

1. Create a new Supabase project named `alumnlink-staging`.
2. Run `supabase/.local-stub.sql` is NOT needed there (real Supabase has the auth schema). Apply `supabase/migrations/001…012` in order in the SQL editor, then `supabase/seed.sql`.
3. Create a Render web service `alumnlink-staging` from the same repo, root directory `alumnlink`, and copy every env var from production, changing `APP_URL` to the staging URL and `NEXT_PUBLIC_SUPABASE_URL` / keys to the staging project.
4. In Supabase → Authentication → URL Configuration, add the staging URL to the redirect allow-list.
5. Add a GitHub repository variable `APP_URL` = staging URL, so the `live` CI job runs the pytest suite against staging.
6. Every new migration: apply it on staging first, run the SQL test, then apply to production.

Keep the production service-role key out of staging and the staging key out of production.
