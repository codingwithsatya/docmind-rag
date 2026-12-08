
-- Migration 004: Prepare owner-scoped document uniqueness
-- Phase 1: Add the new constraint without removing the old one.
-- Do not execute until the application cutover is reviewed.
-- Preserves all existing documents and chunks.

BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.documents
    ADD CONSTRAINT documents_owner_file_hash_unique
    UNIQUE (owner_id, file_hash);

COMMIT;
