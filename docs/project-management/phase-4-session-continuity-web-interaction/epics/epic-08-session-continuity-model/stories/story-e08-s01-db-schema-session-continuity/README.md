# E08-S01: DB Schema for Session Continuity

## Description

Add the database columns and tables needed for session continuity. This includes session tracking on threads (session ID, sandbox ID), session locking (prevent concurrent web + CLI access), sync records (track session sync events), and message source tracking.

## Sprint

SPR-04 (Week 7 Day 1-2)

## Dependencies

Existing thread and threadMessage tables from Phase 1.

## Deliverables

- New columns on `thread` table for session and locking
- New columns on `threadMessage` table for source tracking
- New `sessionSync` table
- Updated thread status enum
- Drizzle migration

## Files Modified/Created

- `packages/db/src/schema/thread.ts` (add columns)
- `packages/db/src/schema/session-sync.ts` (new table)
- `packages/db/src/schema/index.ts` (re-export)
- `packages/types/src/thread.ts` (update types)
- `packages/db/drizzle/` (migration files)
