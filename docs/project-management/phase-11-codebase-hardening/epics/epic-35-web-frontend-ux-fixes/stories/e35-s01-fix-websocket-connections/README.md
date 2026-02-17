# E35-S01 - Fix WebSocket Connections

**Status**: In Progress
**Priority**: HIGH
**Week**: 35 (Days 1-2)
**Epic**: [E35 - Web Frontend UX Fixes](/docs/project-management/phase-11-codebase-hardening/epics/epic-35-web-frontend-ux-fixes/README.md)

## Goal

Consolidate triple WebSocket connections into a single shared connection per user. Currently, three separate WebSocket connections are independently created by different parts of the frontend, causing connection overhead and state inconsistency.

## Problem Statement

Each real-time feature (notifications, task streaming, events) independently calls `createUserConnection()`:

- `contexts/notification-context.tsx:76` — notification connection
- `hooks/use-live-task-stream.ts:80` — task streaming connection
- `hooks/use-realtime-events.ts:37` — real-time events connection

This results in:

- **3x connection overhead** (multiple TCP connections, memory usage)
- **Inconsistent state** (each connection has its own buffer/state)
- **Difficult maintenance** (changes to connection logic require updates in 3 places)
- **Poor performance** (unnecessary handshakes, duplicate subscriptions)

## Solution

Introduce a shared user-level WebSocket connection via a singleton or top-level context provider. All hooks (notifications, task streaming, events) will subscribe to the same connection.

### Architecture

```
WebSocketProvider (top-level context)
  ├── Single shared user connection
  ├── Message router to subscribers
  └── Automatic reconnect & lifecycle management

Hooks/Contexts that consume the shared connection:
  ├── notification-context → subscribes to notifications channel
  ├── use-live-task-stream → subscribes to tasks channel
  └── use-realtime-events → subscribes to events channel
```

## Tasks

See [tasks.md](tasks.md).

## Acceptance Criteria

See [acceptance.md](acceptance.md).

## Technical References

- WebSocket client: `apps/web/src/lib/websocket.ts`
- Current WebSocketProvider: `apps/web/src/contexts/websocket-context.tsx`
- Notification context: `apps/web/src/contexts/notification-context.tsx`
- Live task stream: `apps/web/src/hooks/use-live-task-stream.ts`
- Real-time events: `apps/web/src/hooks/use-realtime-events.ts`

## Risks & Mitigations

| Risk                                                 | Mitigation                                                              |
| ---------------------------------------------------- | ----------------------------------------------------------------------- |
| Breaking existing real-time features during refactor | Add comprehensive tests before refactoring; use feature flags if needed |
| Shared connection state causing race conditions      | Use message queuing and proper subscription management                  |
| Backward compatibility with old connection API       | Maintain adapter layer if other code depends on existing API            |
