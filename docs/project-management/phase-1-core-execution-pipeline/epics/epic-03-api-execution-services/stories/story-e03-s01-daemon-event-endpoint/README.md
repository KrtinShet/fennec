# E03-S01: Daemon Event Endpoint

## Description

Create the API endpoint that receives events from the daemon running inside sandboxes. This endpoint authenticates via daemon token, parses `DaemonEvent[]` payloads, stores messages in the database, and updates thread status on completion or error events.

## Sprint

SPR-02 (Week 3 Day 1-2)

## Dependencies

- E02-S01 (shared types for DaemonEvent)

## Deliverables

- `apps/api/src/routes/daemon-event.ts` -- POST /api/daemon-event route
- Database schema updates for thread messages
- Thread status transition logic

## Files Modified/Created

- `apps/api/src/routes/daemon-event.ts`
- `apps/api/src/index.ts` (route registration)
- `packages/db/src/schema/` (thread message table if needed)
