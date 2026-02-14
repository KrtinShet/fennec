# E03-S01: Tasks

## T1: Create `apps/api/src/routes/daemon-event.ts` -- POST route

- [x] Create route handler for `POST /api/daemon-event`
- [x] Parse request body as `DaemonEvent[]` array
- [x] Validate body against Zod schema from `@fennec/daemon`
- [x] Return 200 on success with `{ received: number }` response
- [x] Return 400 on invalid body with descriptive error
- [x] Return 401 on missing or invalid daemon token
- [x] Register route in `apps/api/src/index.ts`

## T2: Implement daemon token authentication

- [x] Read expected token from `DAEMON_SECRET` environment variable
- [x] Validate `X-Daemon-Token` header against expected token
- [x] Use constant-time comparison to prevent timing attacks
- [x] Return 401 with generic "unauthorized" message on failure
- [x] Skip user session authentication for this endpoint (daemon-only)

## T3: Parse DaemonEvent[] body, store as thread messages in DB

- [x] Insert each `agent_output` event as a thread message record
- [x] Map `ClaudeMessage` fields to thread message columns: `role`, `content`, `type`, `metadata`
- [x] Store `tool_use` events with tool name and input in metadata
- [x] Store `tool_result` events with output in metadata
- [x] Use batch insert for performance (single transaction per request)
- [x] Handle duplicate events idempotently (use event timestamp + threadId as dedup key)

## T4: Update thread status on completion/error events

- [x] On `turn_complete` event: set thread status to `awaiting_input`
- [x] On `error` event: set thread status to `error`, store error details
- [x] On `status_change` event: update thread status accordingly
- [x] Validate status transitions (don't go from `completed` to `working`)
- [x] Log status transitions for debugging

## T5: Capture session_id from result events, store on thread record

- [x] Extract `sessionId` from `turn_complete` and `result` events
- [x] Update thread record with `sessionId` for session continuity
- [x] `sessionId` enables `--resume` on subsequent messages in the same thread
- [x] Handle case where sessionId is already set (update only if different)
