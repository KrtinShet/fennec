# E39-S01 Task Breakdown

## T1. Audit all polling patterns in the codebase

- [ ] Search `apps/api/src/services/turn-processor.ts` — record `setInterval` call at line ~51 (`this.timer = setInterval(() => this.tick(), this.config.pollIntervalMs)`) and `DEFAULT_POLL_INTERVAL_MS = 2000`
- [ ] Search `apps/api/src/services/queue.ts` — record `setInterval` call and `DEFAULT_POLL_INTERVAL_MS = 2000`
- [ ] Search `apps/web/src/api/` for all `refetchInterval` configurations in TanStack Query hooks
- [ ] Search `apps/web/src/hooks/` for `setInterval` or polling patterns
- [ ] Search `packages/daemon/` for any polling loops
- [ ] Document all findings: file, line number, poll interval, purpose — create `docs/project-management/phase-12-re-architecture/epics/epic-39-event-driven-architecture/polling-audit.md`

## T2. Design event catalog

- [ ] Create `packages/realtime/src/events.types.ts` with discriminated union type `FennecEvent`:
  - `TurnCreatedEvent`: `{ type: 'turn_created', payload: { turnId, conversationId, workspaceId } }`
  - `TurnStatusChangedEvent`: `{ type: 'turn_status_changed', payload: { turnId, status, conversationId } }`
  - `TurnCompletedEvent`: `{ type: 'turn_completed', payload: { turnId, conversationId, tokensUsed? } }`
  - `TaskQueuedEvent`: `{ type: 'task_queued', payload: { taskId, workspaceId, projectId } }`
  - `TaskStatusChangedEvent`: `{ type: 'task_status_changed', payload: { taskId, status, workspaceId } }`
  - `ExecutionCompleteEvent`: `{ type: 'execution_complete', payload: { executionContextId, sandboxStatus } }`
  - `SandboxStatusChangedEvent`: `{ type: 'sandbox_status_changed', payload: { executionContextId, sandboxStatus, bootingSubstatus? } }`
  - `DaemonMessageEvent`: `{ type: 'daemon_message', payload: { conversationId, role, content, metadata? } }`
  - `QueryInvalidationEvent`: `{ type: 'query_invalidation', payload: { queryKeys: string[][] } }` — for frontend cache busting

## T3. Design PostgreSQL channel naming convention

- [ ] Create `packages/realtime/src/channels.ts` with typed channel name helpers:
  - `fennec:turns` — global channel for all turn_created events (turn processor subscribes)
  - `fennec:tasks` — global channel for all task_queued events (queue processor subscribes)
  - `fennec:execution:{workspaceId}` — per-workspace execution events
  - `fennec:conversation:{conversationId}` — per-conversation daemon messages and status
  - `fennec:client:{sessionId}` — per-client WebSocket invalidation push
- [ ] Export `channelFor(type, id?)` function that returns the channel string
- [ ] Add `MAX_CHANNEL_LENGTH = 63` validation (PostgreSQL channel name limit)

## T4. Design in-process event bus interface

- [ ] Define `IEventBus` interface in `packages/realtime/src/event-bus.types.ts`:
  - `publish<T extends FennecEvent>(event: T): Promise<void>`
  - `subscribe<T extends FennecEvent>(type: T['type'], handler: (event: T) => Promise<void>): () => void` (returns unsubscribe function)
  - `subscribeAll(handler: (event: FennecEvent) => Promise<void>): () => void`
- [ ] Two implementations: `PgEventBus` (LISTEN/NOTIFY for cross-process) and `LocalEventBus` (EventEmitter for in-process)
- [ ] `CompositeEventBus` that publishes to both — used in API server startup

## T5. Design failure handling strategy

- [ ] Document in `docs/system-design/event-bus-architecture.md`:
  - PostgreSQL connection loss → listener reconnects with exponential backoff (max 30s) — no events are lost because `pending` status in DB is the source of truth; missed notify = processor re-checks on reconnect
  - Handler throws → log error, do NOT crash the process; retry for idempotent handlers (turn creation) using existing `RETRY_DELAYS_MS = [3_000, 10_000, 30_000]` pattern from turn-processor.ts
  - Duplicate notifications → handlers must be idempotent; use `processing` flags and DB `FOR UPDATE` to prevent double-processing
  - WebSocket client disconnect → events buffered server-side for up to 30 seconds; on reconnect, client receives missed events via a `since` timestamp query

## T6. Evaluate pg-listen vs. raw pg LISTEN/NOTIFY

- [ ] Research `pg-listen` npm package — check if it handles reconnect logic, TypeScript support, payload size limits
- [ ] Evaluate raw `pg` LISTEN/NOTIFY via dedicated connection (not pool — pool connections can't hold LISTEN state)
- [ ] Evaluate `pg-boss` — overkill for in-app eventing but provides durability guarantees
- [ ] Write decision record in the architecture doc: recommend raw `pg` with a thin wrapper (128KB payload limit is sufficient for all event types; pg-listen adds reconnect logic but is unmaintained)

---

Total Estimate: 1.5 days
