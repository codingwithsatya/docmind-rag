
# Migration 003 — Document Ownership Plan

Status: DESIGN ONLY — NOT EXECUTED

## Verified baseline
- 4 completed documents
- 537 document chunks
- 0 orphaned chunks
- 1 confirmed Supabase Auth user
- RLS enabled, no policies
- FastAPI uses postgres with BYPASSRLS

## Proposed schema
- Add nullable documents.owner_id UUID
- Reference auth.users(id)
- Preserve existing document IDs and chunks
- Do not reindex embeddings
- Keep existing global file_hash constraint temporarily

## Legacy document handling
- Existing documents initially remain unassigned
- Establish rightful ownership before backfilling
- Never assign all documents automatically

## Future security changes
- Verify Supabase JWTs in FastAPI
- Require authentication on document endpoints
- Enforce document ownership on reads and writes
- Replace privileged runtime database access
- Introduce owner-aware RLS policies
- Redesign file deduplication for multiple users

## Rollout sequence
1. Review schema and migration design
2. Prepare migration 003 SQL
3. Test against a disposable database
4. Apply additive migration after approval
5. Verify all documents and chunks remain intact
6. Implement authentication and ownership enforcement
7. Test unauthorized access and cross-user isolation
8. Enable multi-document retrieval

## Rollback strategy
- Back up the database before migration
- Preserve existing data and constraints
- Revert application dependencies before schema rollback
- Do not drop ownership metadata after it is populated
  without reviewing its impact
