/**
 * FILE: supabase/migrations/015_verification_docs_size_limit.sql
 * PURPOSE: Phase 1 — server-side backstop for the verification-docs bucket. The client now compresses images to
 *          <= 300 KB and caps a PDF at 2 MB; this lowers the bucket limit from 8 MB to 3 MB so a direct upload
 *          that skips the client check still cannot fill the 1 GB free bucket.
 * TYPE: migration
 * CALLED BY: Supabase SQL editor / supabase db push — run after 014, in order
 * CALLS: storage.buckets (004_storage.sql created the row)
 * EXPORTS: storage.buckets 'verification-docs' file_size_limit = 3145728
 * CONTROL FLOW: applied once; rollback: 015_verification_docs_size_limit_rollback.sql
 * SIZE: small
 */
update storage.buckets set file_size_limit = 3145728 where id = 'verification-docs';
