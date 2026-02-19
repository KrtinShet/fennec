# E39-S02 Task Breakdown

## T1. Implement `packages/realtime/src/pg-notify.ts`

- [x] Create `PgNotifyService` class using raw `pg` (already a transitive dependency via drizzle-orm/node-postgres)
- [x] Constructor: `constructor(connectionString: string)` — creates a dedicated `pg.Client` (NOT from pool — LISTEN connections must be persistent)
- [x] Implement `connect(): Promise<void>` — calls `client.connect()`, registers `client.on('notification', this.handleNotification)`, calls `client.on('error', this.handleError)`
- [x] Implement `listen(channel: string): Promise<void>` — calls `client.query('LISTEN $1', [channel])`; stores channel in `this.channels: Set<string>`
- [x] Implement `unlisten(channel: string): Promise<void>` — calls `client.query('UNLISTEN $1', [channel])`
- [x] Implement `notify(channel: string, payload: FennecEvent): Promise<void>` — calls `client.query('SELECT pg_notify($1, $2)', [channel, JSON.stringify(payload)])`; validates `JSON.stringify(payload).length <= 7950` (pg notify payload limit is 8000 bytes — leave headroom)
- [x] Implement `handleNotification(msg: pg.Notification): void` — parses `msg.payload` as JSON, validates shape against `FennecEvent` discriminated union, dispatches to registered handlers for `msg.channel`
- [x] Implement `subscribe(channel: string, handler: (event: FennecEvent) => Promise<void>): () => void` — adds handler to `this.handlers: Map<string, Set<handler>>`, auto-calls `listen(channel)` if not already listening; returns unsubscribe function
- [x] Implement `handleError(err: Error): void` — logs error, schedules reconnect with exponential backoff starting at 1s, max 30s: `[1000, 2000, 4000, 8000, 16000, 30000]`
- [x] Implement `reconnect(): Promise<void>` — closes existing client, creates new client, calls `connect()`, re-registers all channels from `this.channels`
- [x] Implement `disconnect(): Promise<void>` — calls `client.end()`, clears channels and handlers
- [x] Add `isConnected: boolean` getter based on client state

## T2. Implement `packages/realtime/src/local-event-bus.ts`

- [x] Create `LocalEventBus` class extending Node.js `EventEmitter`
- [x] Implement `publish<T extends FennecEvent>(event: T): Promise<void>` — calls `this.emit(event.type, event)` synchronously; wraps in Promise for interface compatibility
- [x] Implement `subscribe<T extends FennecEvent>(type: T['type'], handler: (event: T) => Promise<void>): () => void` — calls `this.on(type, handler)`, returns `() => this.off(type, handler)`
- [x] Implement `subscribeAll(handler: (event: FennecEvent) => Promise<void>): () => void` — subscribes to all event types in the catalog
- [x] Set `setMaxListeners(100)` to prevent Node.js MaxListenersExceededWarning in large deployments

## T3. Implement `packages/realtime/src/composite-event-bus.ts`

- [x] Create `CompositeEventBus` that wraps both `LocalEventBus` and `PgNotifyService`
- [x] `publish(event)`: calls `pgNotify.notify(channelFor(event.type), event)` (cross-process) AND `localBus.publish(event)` (in-process) — both fire in parallel via `Promise.all`
- [x] `subscribe(type, handler)`: subscribes to `localBus` only — local handlers don't need to bridge from pg (pg events go to their own subscriptions)
- [x] `subscribeFromPg(channel, handler)`: subscribes to `pgNotify` channel — used by turn processor and queue processor to react to events from OTHER processes (e.g., daemon)

## T4. Create singleton event bus at `apps/api/src/lib/event-bus.ts`

- [x] Import `CompositeEventBus`, `PgNotifyService`, `LocalEventBus` from `@fennec/realtime`
- [x] Export singleton `eventBus: CompositeEventBus` initialized with `DATABASE_URL` env var
- [x] Export `initEventBus(): Promise<void>` called at API startup in `apps/api/src/index.ts` (before route registration)
- [x] In `apps/api/src/index.ts`, call `await initEventBus()` after DB connection is established

## T5. Add publish call in `apps/api/src/services/thread-turn` dispatch path

- [x] In the turn dispatch handler (currently `POST /api/projects/:projectId/threads/:id/dispatch` in `apps/api/src/routes/thread.ts`), after inserting the `thread_turn` row, call `eventBus.publish({ type: 'turn_created', payload: { turnId, conversationId, workspaceId } })`
- [x] In the task create handler (wherever task status is set to `queued`), call `eventBus.publish({ type: 'task_queued', payload: { taskId, workspaceId, projectId } })`
- [x] In `apps/api/src/services/daemon-event.ts`, after storing a daemon message, call `eventBus.publish({ type: 'daemon_message', payload: { conversationId, role, content } })`

## T6. Write unit tests

- [x] Create `packages/realtime/src/__tests__/local-event-bus.test.ts`
  - Test `publish` + `subscribe` round-trip
  - Test `unsubscribe` function stops handler from receiving events
  - Test `subscribeAll` receives all event types
- [x] Create `packages/realtime/src/__tests__/pg-notify.test.ts` using a mock `pg.Client`
  - Test `listen` calls `client.query('LISTEN ...')`
  - Test `handleNotification` dispatches parsed event to handler
  - Test reconnect is scheduled after error
  - Test payload size validation rejects events > 7950 bytes
- [x] Run `pnpm --filter realtime test`

---

Total Estimate: 2.5 days
