# Query baseline — Phase 3 (seeded data, local Postgres 15)

Seeded into a local Postgres 15 (same migrations 001–020 + the Supabase stub):
**2,000 users, 20,000 posts, 20,000 likes, 10,000 comments, 1,000 conversations, 100,000 messages,
5,000 notifications**, then `ANALYZE`.

`EXPLAIN (ANALYZE, BUFFERS)` on the hot queries — all ran with the indexes from 001 and 013, **no new
index was added** (nothing justified one).

| Query | Plan | Time |
|---|---|---|
| Feed page 1 — `posts where college_id = ? order by created_at desc, id desc limit 21` | Index Scan on `posts_college_id_created_at_idx` + incremental sort (21 rows) | **0.09 ms** |
| Feed page 2 — same + the cursor predicate | same index, filter removes 249 rows | **0.11 ms** |
| Feed as a signed-in member (RLS: `is_verified()` + `my_network_college_ids()` per row) | index scan, filter per row | **8.7 ms** |
| Inbox page 1 — `my_conversations(20, 0)` | function scan (20 rows) | **3.2 ms** |
| Inbox count — `my_conversations_count()` | | **0.46 ms** |
| Directory — `directory_search('seed', null, 21, 0)` | function scan | **6.0 ms** |
| Conversation messages — `messages where conversation_id = ? order by created_at desc limit 100` | Bitmap Index Scan on `messages_conversation_id_created_at_idx` | **0.4 ms** |
| Notifications — `user_id = ? order by created_at desc limit 20` | Index Scan on `notifications_user_created` | **0.03 ms** |
| Admin user page — `admin_users_page(college, null, 20, 0)` | function scan | **0.7 ms** |
| Admin user count | | **0.9 ms** |
| Post likes for 20 feed posts (the embedded `post_likes(count)`) | GroupAggregate over the PK index | **0.15 ms** |
| `is_verified()` as the function owner (RLS bypassed) | two index scans: `user_roles_user_id_idx` + `verification_requests_user_created` | **0.02 ms** |

## What the numbers say

- The indexes from 001 + 013 already cover every hot path. **No migration for indexes in Phase 3.**
- The most expensive plan is the RLS-filtered feed at 8.7 ms: the policy calls `is_verified()` and
  `my_network_college_ids()` once per row. At 21 rows that is fine; if a feed ever returns hundreds of
  rows per page, revisit (e.g. one `can_see_post(college_id)` helper). Not now.
- `my_conversations` does two correlated subqueries per conversation (last body, unread count); with
  paging to 20 rows it is 3 ms. Fine.
- Before Phase 3 the admin user pages loaded every user in scope and the inbox loaded every
  conversation — with this data that is 2,000 rows and 1,000 rows per page view.

## Reproduce

```bash
python3 /scratch/work/seed_bench.py     # local pgserver: stub + migrations + seed + EXPLAIN ANALYZE
```
(the script is a one-off; the numbers above are its output.)
