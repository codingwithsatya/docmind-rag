
-- Migration 007: Require ownership for every document
-- REVIEW ONLY — DO NOT EXECUTE YET
--
-- Preconditions:
-- 1. All existing documents have valid owner_id values
-- 2. Application ingestion writes authenticated owner_id
-- 3. Document ingestion is paused during execution

BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';

-- Prevent new rows from being inserted while checking
-- the ownership state and modifying the column.
LOCK TABLE public.documents IN ACCESS EXCLUSIVE MODE;

-- Abort if any document is missing an owner.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.documents
        WHERE owner_id IS NULL
    ) THEN
        RAISE EXCEPTION
            'Cannot enforce NOT NULL: unowned documents exist';
    END IF;
END
$$;

-- Require an owner for all future document records.
ALTER TABLE public.documents
    ALTER COLUMN owner_id SET NOT NULL;

COMMIT;
