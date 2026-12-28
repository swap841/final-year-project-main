---
name: deploy-check
description: Pre-flight checks before a Render deploy, with a rollback plan. Never deploy without the owner's explicit yes.
---
Project: AlumnLink, repo swap841/final-year-project-main, app in alumnlink/.

Check:
- yarn install --frozen-lockfile && yarn build passes locally with an empty .env.local
- every variable in .env.example is set on Render; APP_URL equals the Render URL
- FIREBASE_SERVICE_ACCOUNT_JSON is single-line JSON
- the health check path /api/health returns 200 and does not hit the database
- the migrations for this release are run in order in the Supabase SQL editor, before the deploy
- rollback plan: the previous deploy on Render, and the migration state before this release
- backups: a Supabase backup, or a dump with a tested restore

Report: checklist result, risks, rollback steps.
