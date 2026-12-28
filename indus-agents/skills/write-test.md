---
name: write-test
description: Write the tests an AlumnLink change needs, including the abuse cases.
---
Project: AlumnLink, repo swap841/final-year-project-main, app in alumnlink/.

Every test has these cases:
- happy path: a valid user in the right role and college
- wrong role (403)
- another college (row invisible or rejected)
- anonymous visitor (401, or counts only)
- bad input: missing field, wrong type, over-long text, bad URL, bad UUID
- repeat submit: double click, same request twice

Two kinds:
- pytest in alumnlink/tests/: read-only against APP_URL (see test_public_api.py); never write to production data.
- SQL test next to a migration (supabase/.local-*-test.sql): run on local Postgres and prove the RLS rule.

Report the command and the real output.
