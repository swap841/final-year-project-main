---
name: new-api-route
description: Add a Route Handler under src/app/api with the right auth, origin check, rate limit and JSON shape.
---
Project: AlumnLink, repo swap841/final-year-project-main, app in alumnlink/.

1. Header block with TYPE: api-route.
2. Decide the auth: public (counts only, no personal data), session (requireUser or requireRole), or webhook (HMAC signature, no session).
3. For state-changing routes check the Origin against APP_URL (see lib/http.ts) and rate-limit with rateLimit(key, limit, windowMs) plus tooManyRequests(retryAfter) from lib/rate-limit.ts.
4. Validate the body with a zod .strict() schema.
5. Never return more than the caller may see — use the RPCs (public_stats, directory_search) instead of wide selects.
6. Set Cache-Control on public GETs (revalidate = 60 is fine).
7. Add a pytest case in alumnlink/tests/ for the happy path and the rejected path.

Run yarn typecheck and yarn lint.
Return: what you did, evidence, open risks.
