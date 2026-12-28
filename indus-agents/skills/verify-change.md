---
name: verify-change
description: Run typecheck, lint, build and the tests, and report the real output before calling a change done.
---
Project: AlumnLink, repo swap841/final-year-project-main, app in alumnlink/.

Inside alumnlink/:
1. yarn typecheck
2. yarn lint
3. yarn build   (it works with an empty .env.local)
4. the tests that cover the change (pytest in alumnlink/tests/, or the SQL test file)

Report the real output: the exact command, the exit code, and the failing lines if any.
Never say "should pass". If a check fails, fix the cause — do not weaken the check, the test or the lint rule.
After 2 failed fix attempts, stop and ask the owner.
