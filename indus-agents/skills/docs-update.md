---
name: docs-update
description: Keep headers, FILE_MAP, ROUTES, CONTROL_FLOW, DECISIONS and TASKS in step with the code.
---
Project: AlumnLink, repo swap841/final-year-project-main, app in alumnlink/.

When a change lands:
1. Update the file header block of every file you touched (FILE, PURPOSE, CALLED BY, CALLS, EXPORTS, CONTROL FLOW, SIZE).
2. Run node scripts/gen-file-map.mjs inside alumnlink/ to regenerate docs/FILE_MAP.md.
3. Update alumnlink/docs/ROUTES.md for a new route, CONTROL_FLOW.md for a new flow, DECISIONS.md for a new decision with its reason.
4. Keep the task list in alumnlink/docs/TASKS.md: mark items done, add new ones.
5. Write plain language. No invented facts — describe what the code does.
