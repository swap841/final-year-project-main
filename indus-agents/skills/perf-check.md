---
name: perf-check
description: Measure first, then fix the slow path — queries, indexes, Realtime, bundle, caching.
---
Project: AlumnLink, repo swap841/final-year-project-main, app in alumnlink/. Measure first; change only what the numbers justify.

Look at:
- Supabase queries: select only needed columns; no select('*') on wide tables in lists; no query inside a loop (N+1)
- indexes: every column used in a policy, a filter or an order has one (see 001_schema.sql)
- RLS helpers: SECURITY DEFINER functions should be stable and indexed
- Realtime: subscribe to the narrowest filter; unsubscribe on unmount
- bundle: dynamic import heavy parts (the three.js hero is lazy-loaded); check the build output
- caching: public reads use revalidate or Cache-Control
- rate limits: the in-memory limiter is per Render instance

Report: what you measured, the number, the change, the new number. Staging only.
