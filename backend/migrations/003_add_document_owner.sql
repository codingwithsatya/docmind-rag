-- Migration 003: Add document ownership metadata
-- Supabase dependency: auth.users
-- Does not assign owners or enable authorization.
-- Existing document and chunk records are preserved.

BEGIN;

SET LOCAL lock_timeout = '5s';

ALTER TABLE public.documents
    ADD COLUMN IF NOT EXISTS owner_id UUID;

DO $$
DECLARE
    owner_column_type TEXT;
BEGIN
    SELECT format_type(a.atttypid, a.atttypmod)
    INTO owner_column_type
    FROM pg_attribute a
    WHERE a.attrelid = 'public.documents'::regclass
      AND a.attname = 'owner_id'
      AND NOT a.attisdropped;

    IF owner_column_type IS DISTINCT FROM 'uuid' THEN
        RAISE EXCEPTION
            'Unexpected owner_id column type: %',
            owner_column_type;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'public.documents'::regclass
          AND conname = 'documents_owner_id_fkey'
    ) THEN
        ALTER TABLE public.documents
            ADD CONSTRAINT documents_owner_id_fkey
            FOREIGN KEY (owner_id)
            REFERENCES auth.users(id);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'public.documents'::regclass
          AND contype = 'f'
          AND conname = 'documents_owner_id_fkey'
          AND confrelid = 'auth.users'::regclass
          AND pg_get_constraintdef(oid) =
              'FOREIGN KEY (owner_id) REFERENCES auth.users(id)'
    ) THEN
        RAISE EXCEPTION
            'Document owner foreign key does not match expected definition';
    END IF;
END
$$;

COMMIT;