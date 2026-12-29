/**
 * FILE: src/lib/feed-cursor.ts
 * PURPOSE: The feed cursor (?before=<created_at>_<id>) as three tiny pure functions (Phase 3) — kept free of
 *          imports so they can be unit-tested.
 * TYPE: lib
 * CALLED BY: app/(app)/feed/page.tsx
 * CALLS: none
 * EXPORTS: FeedCursor, parseFeedCursor(raw), feedCursorFor(post), feedCursorFilter(cursor)
 * CONTROL FLOW: URL → parseFeedCursor (malformed → null = first page) → feedCursorFilter (PostgREST or=)
 *               → last post shown → feedCursorFor → next URL
 * SIZE: small
 */
export type FeedCursor = { at: string; id: string };

const UUID_RE = /^[0-9a-f-]{36}$/;

/** Parse ?before=<created_at>_<id>. Anything malformed → null (treated as the first page). */
export function parseFeedCursor(raw: string | null | undefined): FeedCursor | null {
  if (!raw) return null;
  const sep = raw.lastIndexOf('_');
  if (sep <= 0) return null;
  const at = raw.slice(0, sep);
  const id = raw.slice(sep + 1);
  if (Number.isNaN(Date.parse(at)) || !UUID_RE.test(id)) return null;
  return { at, id };
}

/** The cursor for the next page: the (created_at, id) of the last post shown. */
export function feedCursorFor(post: { created_at: string; id: string } | null | undefined): string | null {
  return post ? `${post.created_at}_${post.id}` : null;
}

/** The PostgREST `or` filter that selects everything older than the cursor (ties broken by id). */
export function feedCursorFilter(c: FeedCursor): string {
  return `created_at.lt.${c.at},and(created_at.eq.${c.at},id.lt.${c.id})`;
}
