---
name: commit-pr
description: Commit and PR rules for AlumnLink — one task per commit, no secrets, no history rewrites.
---
Rules for every commit:
- One task per commit; message in the imperative: "Add RLS policy for message delete".
- Never commit .env.local, keys, service-account JSON or tokens. Check git status before you commit.
- Never force-push; never rewrite main history.
- Never edit an existing migration file; add a new number.
- A commit that changes behaviour includes its test and its doc update.
- Before the commit run verify-change.
