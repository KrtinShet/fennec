# E03-S02: Sandbox Manager Service

## Description

Create the sandbox manager service that sits in the API layer and manages sandbox lifecycle. This service provisions sandboxes for threads, tracks their status in the database, handles hibernation on thread completion, and cleans up unused sandboxes.

## Sprint

SPR-02 (Week 3 Day 2-3)

## Dependencies

- E01-S04 (sandbox orchestration layer)

## Deliverables

- `apps/api/src/services/sandbox-manager.ts` -- sandbox pool management
- Database schema additions for sandbox tracking

## Files Modified/Created

- `apps/api/src/services/sandbox-manager.ts`
- `packages/db/src/schema/` (sandbox columns on thread table)
