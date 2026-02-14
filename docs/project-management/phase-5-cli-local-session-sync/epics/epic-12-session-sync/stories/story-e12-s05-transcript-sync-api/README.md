# E12-S05: Transcript Sync API

## Description

Create the server-side API endpoints that support session pull and push operations. The session data endpoint returns the complete session payload for pull, and the message sync endpoint accepts locally-created transcript entries for push. Includes deduplication logic and WebSocket notifications.

## Sprint

SPR-06 (Week 12 Day 2-3)

## Dependencies

E03 (API services), E08 (session continuity model).

## Deliverables

- GET /api/threads/:id/session endpoint
- POST /api/threads/:id/messages/sync endpoint
- Message deduplication logic
- WebSocket broadcast on sync complete

## Files Modified/Created

- `apps/api/src/routes/thread.ts` (add session and sync endpoints)
- `apps/api/src/services/session.ts` (session data assembly, message sync logic)
