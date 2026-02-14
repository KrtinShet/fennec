# E12-S01: Session Lock API

## Description

Implement the session locking mechanism that prevents cloud and local agents from conflicting on the same thread. The lock API supports acquiring, releasing, and auto-expiring locks. The queue processor is updated to respect locks before dispatching work.

## Sprint

SPR-06 (Week 11 Day 1-2)

## Dependencies

E03 (API services), E08 (session continuity fields on thread table).

## Deliverables

- Lock/unlock API endpoints on threads
- Lock validation logic (fail if thread is working/booting)
- Stale lock auto-expiry (24h)
- Queue processor lock check

## Files Modified/Created

- `apps/api/src/routes/thread.ts` (add lock endpoints)
- `apps/api/src/services/thread.ts` (lock logic)
- `packages/db/src/schema.ts` (lockedBy, lockType, lockedAt fields)
- `apps/api/src/services/queue.ts` (lock check before dispatch)
