
-- Migration 006: Retire global file-hash uniqueness
-- REVIEW ONLY — DO NOT EXECUTE YET
--
-- Requires:
-- 1. Document ingestion paused
-- 2. Application using ON CONFLICT (owner_id, file_hash)
-- 3. Composite unique constraint already present
--
-- Does not delete documents or chunks.

BEGIN;

SET LOCAL lock_timeout = '5s';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'public.documents'::regclass
          AND conname = 'documents_owner_file_hash_unique'
          AND contype = 'u'
    ) THEN
        RAISE EXCEPTION
            'Required owner-scoped uniqueness constraint is missing';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'public.documents'::regclass
          AND conname = 'documents_file_hash_unique'
          AND contype = 'u'
    ) THEN
        RAISE EXCEPTION
            'Expected global file-hash constraint is missing';
    END IF;
END
$$;

ALTER TABLE public.documents
    DROP CONSTRAINT documents_file_hash_unique;

COMMIT;
