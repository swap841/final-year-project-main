---
name: new-page
description: Add or change an App Router screen with the four states, role gate, tokens and ui primitives.
---
Project: AlumnLink, repo swap841/final-year-project-main, app in alumnlink/.

1. Find the route and role in alumnlink/docs/ROUTES.md and DESIGN_MAP.md.
2. Server Component by default: fetch with createClient() (RLS) in the page; add 'use client' only for interactivity.
3. Gate the route by role in the layout and middleware, and check again in the page (requireRole) when it loads private data.
4. Every screen needs four states: loading (loading.tsx or a skeleton), empty, error (error.tsx) and success.
5. Use the existing ui primitives in src/components/ui and the Tailwind tokens. Mobile first, 375px. Plain language.
6. Forms: react-hook-form + zodResolver with a schema from lib/validators.ts, submit to a Server Action through safeAction, show the returned error message.
7. No secrets in client code. Never use dangerouslySetInnerHTML.

Return: what you did, evidence, open risks.
