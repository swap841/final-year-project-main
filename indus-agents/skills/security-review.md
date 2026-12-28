---
name: security-review
description: Read-only security audit checklist for AlumnLink with a severity and a fix per finding.
---
Read-only. Never change code in this task.

Check and report each finding with severity (high, medium, low), file:line, the risk, and the fix:
- RLS on every table; default deny; no using(true) on personal data; no self-referencing policy
- service-role client (createAdminClient) only after requireRole, always filtered by scope
- authorization on every Server Action and Route Handler
- anonymous exposure: /directory, /api/stats, public RPCs — no email, phone, or name+college+role to visitors
- injection: raw SQL, unvalidated ids, URL fields (safeUrl)
- secrets: nothing in client code, nothing committed, .env.example holds names only
- rate limits on auth, invites, messages, payments, fcm
- uploads: bucket policies, 60 s signed URLs, own-folder paths
- Razorpay webhook: HMAC signature verified, idempotent
- personal data under India DPDP: collect only what is needed, delete on request
- dependencies with known bad versions

End with: what you did, evidence, open risks.
