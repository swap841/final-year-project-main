# AlumnLink team for Indus

The 11-agent company rebuilt for Indus (Sarvam Managed Agents), plus the skills that
teach each recurring task the AlumnLink way.

Shape: **one Indus agent — "AlumnLink Team Lead" — with the 11 specialists attached as
inline sub-agents.** The lead hands work to them with `delegate_task`; a sub-agent
cannot delegate further. Inline sub-agents run as the lead, so the lead's skills and
connectors reach every one of them.

## Agents

| Sub-agent | What it does |
|---|---|
| product-manager | idea -> `alumnlink/docs/PRD.md` |
| architect | design + task list -> `alumnlink/docs/ARCHITECTURE.md`, `TASKS.md` |
| ui-designer | flows, screens, states -> `alumnlink/docs/DESIGN.md` |
| frontend-dev | Next.js 15 App Router UI tasks |
| backend-dev | Server Actions, Route Handlers, Supabase SQL/RLS, integrations |
| qa-tester | acceptance + abuse cases, real test output |
| code-reviewer | read-only review, APPROVE or CHANGES |
| security-auditor | read-only audit: RLS, secrets, uploads, Razorpay webhooks, DPDP |
| performance-engineer | queries, indexes, bundle, load tests |
| devops | CI, Render config, backups, rollback |
| tech-writer | setup, API, admin and user guides |

## Skills

One skill per recurring task. Each one is the project's own convention (helpers, header
block, migration numbering, checks), so the agents follow the codebase instead of guessing.

| Skill | Use when |
|---|---|
| `new-migration` | a task needs SQL — next number, RLS, helper functions, a test |
| `rls-policy-check` | writing or checking a policy or a SECURITY DEFINER function |
| `new-server-action` | adding an action in `src/lib/actions/` (safeAction, zod, requireRole) |
| `new-api-route` | adding a route handler in `src/app/api/` (auth, origin, rate limit) |
| `new-page` | adding or changing a screen (four states, role gate, tokens) |
| `verify-change` | before calling any change done (typecheck, lint, build, tests) |
| `write-test` | a change needs tests, including the abuse cases |
| `bug-fix` | something is broken (reproduce, cause, smallest fix, test) |
| `security-review` | before merging and before a release |
| `code-review` | every finished change |
| `perf-check` | a slow path or before launch |
| `docs-update` | after a change: headers, FILE_MAP, ROUTES, CONTROL_FLOW, DECISIONS, TASKS |
| `deploy-check` | before a Render deploy (owner's yes first) |
| `commit-pr` | every commit |

## Create it

Needs Python 3.9+ and a Sarvam API key from the Sarvam dashboard.

```bash
export SARVAM_API_KEY="your-key"

python3 indus-agents/create_indus_agents.py --dry-run   # payload.json, prints the 11 sub-agents
python3 indus-agents/create_indus_agents.py             # create or update the lead, save a version, deploy

python3 indus-agents/create_indus_skills.py --dry-run   # prints the 14 skills
python3 indus-agents/create_indus_skills.py             # create/update skills, attach to the lead, deploy
```

Both scripts read the `.md` files, call `https://chat.sarvamclaw.sarvam.ai`
(`/v2/agents`, `/v2/skills`, `/v1/agents/{id}/skills/{skillId}`, `/versions`, `/deploy`)
and are safe to rerun after editing a file — they update the same agent and skills.
The key is read from the environment only.

After the first run, open Indus -> Agents -> **AlumnLink Team Lead** and:

1. Connect the **GitHub** connector (repo `swap841/final-year-project-main`).
2. Add a knowledge base: `PROJECT_CONTEXT.md` and the files in `alumnlink/docs/`.
3. Keep **sandbox** on so the dev agents can run `yarn typecheck`, `yarn lint`, `yarn build` and tests.
4. Test in the Playground: "Fix the /directory leak. Run the full flow."

## Without code (Indus Agent Builder)

1. Open indus.sarvam.ai -> **Agents** -> new agent.
2. Paste this as the description and let the builder draft:

   > A team lead for AlumnLink, a verified alumni and student network (Next.js 15 App Router, Supabase Postgres with RLS, Firebase FCM push only, Razorpay, SMTP, Render). It delegates work to 11 sub-agents in this order: product-manager, architect, ui-designer, frontend-dev or backend-dev, qa-tester, code-reviewer and security-auditor, devops, tech-writer. It stops for owner approval after the PRD, after the architecture and before any production deploy. Never edit an existing SQL migration; add the next number. Never commit secrets, delete data, spend money or deploy without approval. After 2 failed fix attempts, stop and ask.

3. Replace the drafted instructions with the body of `team-lead.md` (drop the front matter).
4. Add the 11 sub-agents from `agents/*.md` (name, description, instructions).
5. Add the 14 skills from `skills/*.md` (name, description, body) and attach them to the lead.
6. Connect GitHub, add the knowledge base, test in the Playground.

## Files

- `team-lead.md` — the lead's instructions (the company rules)
- `agents/*.md` — the 11 sub-agents
- `skills/*.md` — the 14 skills
- `create_indus_agents.py`, `create_indus_skills.py` — build and send everything to the API
- `payload.json` — generated by `--dry-run`
