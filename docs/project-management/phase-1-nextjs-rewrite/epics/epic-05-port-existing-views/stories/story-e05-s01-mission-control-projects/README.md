# E05-S01 — Mission Control + Projects

## Meta

| Field | Value |
|-------|-------|
| Epic | E05 - Port Existing Views |
| Sprint | Sprint 3 |
| Planned Window | Week 5 Day 3-5 |
| Status | Planned |

## Goal

Port the Mission Control dashboard and Projects list to Next.js App Router pages. The Mission Control view is the primary landing page showing attention-requiring items, live activity, and system health. The Projects page lists all registered projects with create capability.

## Deliverables

- `/dashboard` page (Mission Control) with AttentionQueue, LiveWorkStream, SystemPulse
- `/projects` page (project list with create form/modal)
- React Query hooks replacing usePolling, WebSocket integration via useDaemonEvents

## Dependencies

- E01-S03 (API client for daemon communication)
- E01-S04 (layout shell with sidebar and content area)

## Task Breakdown

- [Tasks](./tasks.md)

## Acceptance Criteria

- [Acceptance](./acceptance.md)
