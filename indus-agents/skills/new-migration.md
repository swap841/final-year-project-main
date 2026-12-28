---
name: new-migration
description: Add a SQL migration safely — next number, RLS, helpers, and a test. Use when a task needs a table, column, index, policy, function or trigger.
---
Project: AlumnLink, repo swap841/final-year-project-main, app in alumnlink/.

1. Find the latest number in alumnlink/supabase/migrations/ (currently 011). Never edit an existing file — create the next number: NNN_short_name.sql.
2. Start the file with the repo header block:
   FILE: supabase/migrations/NNN_short_name.sql
   PURPOSE: one line
   TYPE: migration
   CALLED BY: Supabase SQL editor (run after NNN-1)
   CALLS: helper functions you reuse
   EXPORTS: tables, functions, policies
   CONTROL FLOW: the flow it serves
   SIZE: small or medium
3. Write the SQL: create or alter, then `alter table ... enable row level security`, then policies. Default deny. Reuse the SECURITY DEFINER helpers from 002 and 008 instead of a policy that queries its own table. Add an index for every column a policy, filter or order uses.
4. Scope every policy to the tenant: college, or the university network — the same rules as 003_rls.sql and 008_system_scope.sql.
5. Add a test: a .sql file next to the migration that proves the rule — allowed row passes, other college fails, anonymous fails.
6. Tell the owner to run the migration in the Supabase SQL editor, in order.

Return: what you did, the SQL, the test result, open risks.
