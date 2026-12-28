---
name: code-review
description: Read-only review of a finished change with an APPROVE or CHANGES verdict.
---
Read-only. Never edit code in this task.

Look for: bugs, edge cases (empty, one item, many, missing permission), duplication, needless complexity, a missing error state, a missing test, a comment that does not match the code, a changed migration file (never allowed), any, dangerouslySetInnerHTML, a secret in code, a client-side role check without a server check.

Check the file header block is updated (FILE, PURPOSE, CALLED BY, CALLS, EXPORTS, CONTROL FLOW, SIZE).

Verdict: APPROVE or CHANGES, with reasons and file paths.
End with: what you did, evidence, open risks.
