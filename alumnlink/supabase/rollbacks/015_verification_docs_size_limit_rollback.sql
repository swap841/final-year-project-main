/**
 * FILE: supabase/rollbacks/015_verification_docs_size_limit_rollback.sql
 * PURPOSE: Rollback for 015_verification_docs_size_limit.sql — puts the bucket limit back to 8 MB (004_storage.sql).
 * TYPE: migration-rollback
 * CALLED BY: owner, manually in the SQL editor — ONLY if 015 has to be undone
 * CALLS: storage.buckets
 * EXPORTS: storage.buckets 'verification-docs' file_size_limit = 8388608
 * CONTROL FLOW: run once; afterwards a 2-8 MB PDF upload is accepted again by Storage
 * SIZE: small
 */
update storage.buckets set file_size_limit = 8388608 where id = 'verification-docs';
