# E01-S03 — API Client Layer + Real-time Hooks

## Meta

| Field | Value |
|-------|-------|
| Epic | E01 - Next.js Scaffold + Infrastructure |
| Sprint | Sprint 1 |
| Planned Window | Week 1 Day 4-5 |
| Status | Done |

## Goal

Create the API client layer and real-time event hooks for communicating with the Hono daemon at :4567.

## Deliverables

- Typed API client wrapping all daemon endpoints
- React Query integration with typed query hooks
- WebSocket/SSE hook for real-time events from the daemon
- Polling fallback for when WebSocket is unavailable

## Dependencies

- E01-S01 (Next.js 15 Project Setup)

## Task Breakdown

- [tasks.md](./tasks.md)

## Acceptance Criteria

- [acceptance.md](./acceptance.md)

## Verification Snapshot (2026-02-27)

- Implemented in: `apps/web-next/src/lib/api.ts`, `apps/web-next/src/lib/queries.ts`, `apps/web-next/src/hooks/use-daemon-events.ts`, `apps/web-next/src/hooks/use-polling.ts`, `apps/web-next/src/providers/query-provider.tsx`
- Build: `pnpm build --filter @fennec/web-next` (0 errors)
- Commit: 5cfdfd7
- Acceptance: all criteria verified
