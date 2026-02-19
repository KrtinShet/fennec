# Event Bus Architecture

> Status: **Implemented** (Phase 12 / E39)
> Primary source: `packages/realtime/src/`

## Overview

Fennec's event bus is a two-layer system:

1. **PostgreSQL LISTEN/NOTIFY** — Cross-process events (API ↔ execution engine ↔ worker). Implemented in `packages/realtime/src/pg-notify.ts` (`PgNotifyService` class).
2. **Node.js EventEmitter** — In-process dispatch (turn processor, queue processor, WebSocket broadcaster within the same process). Implemented in `packages/realtime/src/local-event-bus.ts` (`LocalEventBus` class).

A **CompositeEventBus** (`packages/realtime/src/composite-event-bus.ts`) combines both layers in each process, ensuring events reach both remote processes and local handlers without redundant PG round-trips.

## Event Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                        API Server Process                       │
│                                                                 │
│  ┌──────────┐    publish()    ┌───────────────────┐             │
│  │  Service  │ ──────────────▶│  CompositeEventBus │             │
│  │  (e.g.    │                │                   │             │
│  │  create   │                │  ┌─────────────┐  │             │
│  │  turn)    │                │  │ LocalEventBus│◀─── subscribe()│
│  └──────────┘                │  │ (EventEmitter)│  │   │        │
│                              │  └──────┬──────┘  │   │        │
│                              │         │ dispatch │   │        │
│                              │         ▼         │   │        │
│                              │  ┌─────────────┐  │   │        │
│  ┌──────────────┐            │  │  Handlers:   │  │   │        │
│  │ TurnProcessor │◀───────────│  │  • TurnProc  │  │   │        │
│  │ (subscribes   │            │  │  • QueueProc │  │   │        │
│  │  turn_created)│            │  │  • WS Push   │  │   │        │
│  └──────────────┘            │  └─────────────┘  │   │        │
│                              │                   │   │        │
│                              │  ┌─────────────┐  │             │
│                              │  │  PgEventBus  │  │             │
│                              │  │  (NOTIFY)    │──┼──┐          │
│                              │  └─────────────┘  │  │          │
│                              └───────────────────┘  │          │
│                                                     │          │
└─────────────────────────────────────────────────────┼──────────┘
                                                      │
                                            PG NOTIFY │
                                                      ▼
┌─────────────────────────────────────────────────────────────────┐
│                      PostgreSQL                                 │
│                                                                 │
│  LISTEN "fennec:turns"                                          │
│  LISTEN "fennec:tasks"                                          │
│  LISTEN "fennec:execution:{workspaceId}"                        │
│  LISTEN "fennec:conversation:{conversationId}"                  │
│  LISTEN "fennec:client:{sessionId}"                             │
└─────────────────────────────────────────────────────────────────┘
                                                      │
                                            PG NOTIFY │
                                                      ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Daemon Process (in sandbox)                   │
│                                                                 │
│  PgEventBus.listen("fennec:conversation:{id}")                  │
│  → receives execution commands, status queries                  │
└─────────────────────────────────────────────────────────────────┘
```

## Channel Naming Convention

All channels are prefixed with `fennec:` and must not exceed 63 characters (PostgreSQL identifier limit).

| Channel Pattern                        | Scope            | Events                                         | Subscribers                         |
| -------------------------------------- | ---------------- | ---------------------------------------------- | ----------------------------------- |
| `fennec:turns`                         | Global           | `turn_created`, `turn_status_changed`          | TurnProcessor                       |
| `fennec:tasks`                         | Global           | `task_queued`, `task_status_changed`           | QueueProcessor                      |
| `fennec:execution:{workspaceId}`       | Per-workspace    | `execution_complete`, `sandbox_status_changed` | SandboxManager, WebSocket push      |
| `fennec:conversation:{conversationId}` | Per-conversation | `daemon_message`, `turn_completed`             | WebSocket push, turn processor      |
| `fennec:client:{sessionId}`            | Per-client       | `query_invalidation`                           | WebSocket → frontend TanStack Query |

### Channel Builder

```typescript
import { channelFor } from "@fennec/realtime";

channelFor("turns"); // "fennec:turns"
channelFor("tasks"); // "fennec:tasks"
channelFor("execution", workspaceId); // "fennec:execution:{workspaceId}"
channelFor("conversation", conversationId); // "fennec:conversation:{conversationId}"
channelFor("client", sessionId); // "fennec:client:{sessionId}"
```

## Event Catalog

Defined in `packages/realtime/src/events.types.ts`:

| Event Type               | Payload                                              | Channel                 | Replaces                |
| ------------------------ | ---------------------------------------------------- | ----------------------- | ----------------------- |
| `turn_created`           | turnId, conversationId, workspaceId                  | `fennec:turns`          | TurnProcessor 2s poll   |
| `turn_status_changed`    | turnId, status, conversationId                       | `fennec:turns`          | —                       |
| `turn_completed`         | turnId, conversationId, tokensUsed?                  | `fennec:conversation:*` | —                       |
| `task_queued`            | taskId, workspaceId, projectId                       | `fennec:tasks`          | QueueProcessor 2s poll  |
| `task_status_changed`    | taskId, status, workspaceId                          | `fennec:tasks`          | —                       |
| `execution_complete`     | executionContextId, sandboxStatus                    | `fennec:execution:*`    | —                       |
| `sandbox_status_changed` | executionContextId, sandboxStatus, bootingSubstatus? | `fennec:execution:*`    | —                       |
| `daemon_message`         | conversationId, role, content, metadata?             | `fennec:conversation:*` | —                       |
| `query_invalidation`     | queryKeys: string[][]                                | `fennec:client:*`       | refetchInterval 3s poll |

## Failure Handling Strategy

### 1. PostgreSQL Connection Loss

**Scenario**: The dedicated LISTEN connection drops (PG restart, network blip).

**Strategy**: Reconnect with exponential backoff (max 30 seconds).

```
Attempt 1: immediate reconnect
Attempt 2: wait 1s
Attempt 3: wait 2s
Attempt 4: wait 4s
...
Attempt N: wait min(2^(N-1), 30)s
```

**No events are lost** because the database is the source of truth. Pending turns/tasks have `status = 'pending'` in the DB. On reconnect, the processor re-queries for pending items — any notifications missed during downtime are recovered by the DB state.

### 2. Handler Errors

**Scenario**: A subscribed handler throws an error when processing an event.

**Strategy**: Log the error, do NOT crash the process. For idempotent handlers (e.g., turn creation dispatch), retry using the existing backoff pattern:

```typescript
const RETRY_DELAYS_MS = [3_000, 10_000, 30_000];
```

This matches the existing retry pattern in `apps/api/src/services/turn-processor.ts:16`.

Non-idempotent handlers (e.g., WebSocket push) fail silently — the client will receive the next event or can re-fetch.

### 3. Duplicate Notifications

**Scenario**: PG NOTIFY can deliver the same event more than once (e.g., on reconnect, or if publish is retried).

**Strategy**: All handlers must be idempotent.

- **TurnProcessor**: Uses `UPDATE ... SET status = 'processing' WHERE status = 'pending'` with row-level locking (`FOR UPDATE SKIP LOCKED`). A duplicate notification simply finds no pending rows.
- **QueueProcessor**: Same pattern — DB state prevents double-dispatch.
- **WebSocket push**: Duplicate push is harmless; frontend uses React Query's stale-while-revalidate.

### 4. WebSocket Client Disconnect

**Scenario**: Browser tab loses connection (network switch, laptop sleep).

**Strategy**:

- Events are buffered server-side for up to 30 seconds per client session.
- On reconnect, the client sends a `since` timestamp. The server replays buffered events that occurred after that timestamp.
- If the buffer window is exceeded (>30s disconnect), the client falls back to a full re-fetch of active queries — TanStack Query handles this via `refetchOnWindowFocus` and `refetchOnReconnect`.

### 5. PG NOTIFY Payload Size

**Scenario**: PostgreSQL NOTIFY payload is limited to ~8000 bytes.

**Strategy**: Event payloads are intentionally small (IDs only, no content blobs). The `daemon_message` event includes `content` but messages exceeding 7KB are truncated to a summary with a `truncated: true` flag; the full message is always in the DB.

## Decision Record: pg-listen vs. Raw pg LISTEN/NOTIFY

### Options Evaluated

| Option        | Pros                                    | Cons                                                                |
| ------------- | --------------------------------------- | ------------------------------------------------------------------- |
| **pg-listen** | Built-in reconnect, TypeScript types    | Unmaintained (last publish 2022), wraps pg.Client, adds abstraction |
| **pg-boss**   | Durable queues, scheduling, retries     | Overkill — we need pub/sub not job queues; heavy dependency         |
| **Raw pg**    | No extra deps, full control, maintained | Must implement reconnect logic ourselves                            |

### Decision: Raw `pg` with thin wrapper

**Rationale**:

1. **pg-listen is unmaintained**. Last npm publish was 2022. The `pg` driver itself handles LISTEN/NOTIFY natively — pg-listen is a thin reconnect wrapper that we can implement in ~50 lines.

2. **pg-boss is overkill**. We need lightweight pub/sub notification, not durable job queues. Our durability comes from DB state (pending rows), not from the notification transport.

3. **Raw pg gives full control**. We need a dedicated `pg.Client` (not a pool connection) because LISTEN state is connection-scoped. Pool connections release back to the pool and lose their LISTEN registrations. With raw pg we control the connection lifecycle exactly.

4. **Payload limit is sufficient**. PostgreSQL NOTIFY supports ~8KB payloads. All our events carry IDs (UUIDs = 36 chars), not content. Even the largest event (daemon_message) stays well under 8KB for typical messages.

5. **Reconnect is straightforward**. On `error` or `end` events from the pg.Client:
   - Log the disconnect
   - Exponential backoff reconnect (see Failure Handling §1)
   - Re-issue all LISTEN commands
   - Re-check DB for any pending items missed during downtime

### Implementation Plan (E39-S02)

```typescript
// Thin wrapper around pg.Client for LISTEN/NOTIFY
class PgNotifyService {
  private client: pg.Client;
  private channels = new Set<string>();
  private reconnecting = false;

  async connect(): Promise<void> {
    /* ... */
  }
  async listen(channel: string): Promise<void> {
    /* LISTEN "channel" */
  }
  async notify(channel: string, payload: string): Promise<void> {
    /* NOTIFY "channel", 'payload' */
  }
  async disconnect(): Promise<void> {
    /* UNLISTEN *; client.end() */
  }

  // Reconnect on error with exponential backoff
  private async reconnect(): Promise<void> {
    /* ... */
  }
}
```

This service will be wrapped by `PgEventBus` which adds typed event marshalling on top.
