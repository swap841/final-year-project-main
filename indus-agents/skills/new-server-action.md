---
name: new-server-action
description: Add a Server Action the AlumnLink way — safeAction, zod, requireRole, audit, notify, revalidatePath.
---
Project: AlumnLink, repo swap841/final-year-project-main, app in alumnlink/.

1. File starts with 'use server'; then the header block (FILE, PURPOSE, TYPE: server-action, CALLED BY, CALLS, EXPORTS, CONTROL FLOW, SIZE).
2. Wrap the body in safeAction(async () => { ... }) from lib/action so the client gets {ok, error} instead of a thrown error.
3. Validate input with a zod schema from lib/validators.ts, .strict(). Add the schema there if it is new; sanitise text with text(min, max) and URLs with safeUrl.
4. Authorise on the server: await requireRole([...], { collegeId }) or requireSameCollege(session, collegeId) from lib/permissions. Never trust a client role or id.
5. Use createClient() (RLS) for normal writes. Use createAdminClient() only after the role check, and filter by the caller's scope.
6. After the write: audit(userId, 'entity.action', table, id) when it matters, notify(userId, type, {...}) for the other side, revalidatePath(...) for the pages that change.
7. Return the smallest value the client needs.

Run yarn typecheck and yarn lint.
Return: what you did, evidence, open risks.
