---
name: rls-policy-check
description: Check or write a row-level security policy so a table stays tenant-scoped and default-deny. Use for any new table, policy or SECURITY DEFINER function.
---
Project: AlumnLink, repo swap841/final-year-project-main, app in alumnlink/.

For each table check:
- RLS is enabled and default deny.
- Policies are scoped to the caller: auth.uid() and the caller's college or university network (see 003_rls.sql, 008_system_scope.sql). No `using (true)` on personal data.
- No self-referencing policy (a policy on user_roles that reads user_roles) — use a SECURITY DEFINER helper instead.
- The client cannot INSERT into user_roles, donations or conversations.
- Anonymous visitors get counts only. directory_search() never returns email or phone.
- A server check (requireRole) still exists — RLS is the second layer, not the only one.

Report: table, policy name, what it allows, who could exploit it, the exact fix.
