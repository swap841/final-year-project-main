/**
 * FILE: supabase/migrations/013_performance_indexes.sql
 * PURPOSE: Missing indexes found by the Wave 1 query review — every list page orders by created_at and
 *          several lookups had no supporting index (notifications by time, post_likes by user, posts by author,
 *          jobs by poster, events by creator, event registrations by event, mentorship requests by student).
 * TYPE: migration
 * CALLED BY: Supabase SQL editor / supabase db push — run after 012, in order
 * CALLS: none
 * EXPORTS: 8 indexes (all "if not exists", so a rerun is safe)
 * CONTROL FLOW: applied once, after 012_security_fixes
 * SIZE: small
 */

create index if not exists notifications_user_created on public.notifications (user_id, created_at desc);
create index if not exists post_likes_user on public.post_likes (user_id);
create index if not exists posts_author_created on public.posts (author_id, created_at desc);
create index if not exists jobs_posted_by on public.jobs (posted_by, created_at desc);
create index if not exists events_created_by on public.events (created_by);
create index if not exists event_registrations_event on public.event_registrations (event_id);
create index if not exists mentorship_requests_student on public.mentorship_requests (student_id);
create index if not exists verification_requests_user_created on public.verification_requests (user_id, created_at desc);
