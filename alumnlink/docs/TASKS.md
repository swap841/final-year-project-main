# TASKS

Status: `todo` | `doing` | `done`. Update this file as work moves.
Flow and gates: see `CLAUDE.md` at the repo root.

## P0 — Security (from the audit, do first)
- [ ] Staging Supabase project + SQL test harness for migrations and RLS
- [ ] Migration `012_security_fixes.sql`: close the open RLS findings from the audit, with a test
- [ ] `/directory` shows name, college and role to anonymous visitors — restrict to verified members
- [ ] `/api/stats` returns null; `/api/health` does not touch the database

## P1 — Payments and legal
- [ ] Payment settlement (order → paid → receipt) verified end to end
- [ ] Legal pages: privacy policy, terms
- [ ] CI: typecheck, lint, build and tests on every push

## P2 — Speed and size
- [ ] Bundle split
- [ ] Query and index pass on the slow pages (see performance-engineer)

## Done
- (nothing yet)
