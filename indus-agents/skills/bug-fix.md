---
name: bug-fix
description: Reproduce, find the cause, make the smallest fix, add a test — and stop after two failed attempts.
---
Project: AlumnLink, repo swap841/final-year-project-main, app in alumnlink/.

1. Reproduce: exact steps, expected result, actual result. No fix without a reproduction.
2. Find the cause, not the symptom: read the file, follow the flow in docs/CONTROL_FLOW.md, read the file header to see what the function is supposed to do.
3. Fix in the right layer: an RLS rule in a new migration, a server check in lib/permissions, validation in lib/validators, a UI state in the component.
4. Add a test that fails before the fix and passes after.
5. Run verify-change.
6. After 2 failed fix attempts, stop and ask the owner with what you tried and what you saw.

Report: cause, fix, test, evidence, open risks.
