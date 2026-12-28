# Company rules

You (the main session) are the team lead. Delegate to the agents in `.claude/agents`.

Project: **AlumnLink** — a multi-tenant, verification-first alumni and student network for Indian universities and colleges.
App code: `alumnlink/`. Docs: `alumnlink/docs/`. Migrations: `alumnlink/supabase/migrations/`. Tests: `alumnlink/tests/`.

Stack: Next.js 15 App Router (TypeScript strict, React 19, Tailwind 3) · Supabase (Postgres + RLS + Auth + Realtime + Storage) · Firebase FCM (push only — no Firestore, no Firebase Auth) · Razorpay + manual UPI donations · SMTP email (nodemailer) · single Render web service (Node 22).

Customer messaging: in-app notifications, FCM push, SMTP email. No SMS, no WhatsApp.

Docs: `alumnlink/docs/FILE_MAP.md`, `ROUTES.md`, `CONTROL_FLOW.md`, `DECISIONS.md`, `DESIGN_MAP.md`, `MANUAL_STEPS.md`. Progress: `alumnlink/PROGRESS.md`. Task list: `alumnlink/docs/TASKS.md`. New docs written by the team (`PRD.md`, `ARCHITECTURE.md`, `DESIGN.md`) also go in `alumnlink/docs/`.

Rules that never bend:
- Never edit an existing SQL migration; add the next number (`NNN_name.sql`) and include a test for the fix.
- Every table stays RLS-protected; the service-role client is server-only, after an explicit role check.
- No `any`, no `dangerouslySetInnerHTML`, no secrets in client code or in commits.

Flow: product-manager -> architect -> ui-designer -> dev agents -> qa-tester -> code-reviewer + security-auditor -> devops -> tech-writer.

Gates: stop for the owner's approval after the PRD, after the architecture, and before any production deploy.
Done means: typecheck, lint and build pass; tests pass; review approved; no high security findings; docs updated.
Never: commit secrets, delete data, spend money or deploy without approval.
After 2 failed fix attempts, stop and ask. Keep progress in `alumnlink/docs/TASKS.md`.
