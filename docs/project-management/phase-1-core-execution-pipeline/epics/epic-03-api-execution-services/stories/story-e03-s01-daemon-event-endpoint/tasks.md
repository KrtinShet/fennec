# E03-S01: Tasks

## T1: Create `apps/api/src/routes/daemon-event.ts` -- POST route

- [ ] Create route handler for `POST /api/daemon-event`
- [ ] Parse request body as `DaemonEvent[]` array
- [ ] Validate body against Zod schema from `@fennec/daemon`
- [ ] Return 200 on success with `{ received: number }` response
- [ ] Return 400 on invalid body with descriptive error
- [ ] Return 401 on missing or invalid daemon token
- [ ] Register route in `apps/api/src/index.ts`

## T2: Implement daemon token authentication

- [ ] Read expected token from `DAEMON_SECRET` environment variable
- [ ] Validate `X-Daemon-Token` header against expected token
- [ ] Use constant-time comparison to prevent timing attacks
- [ ] Return 401 with generic "unauthorized" message on failure
- [ ] Skip user session authentication for this endpoint (daemon-only)

## T3: Parse DaemonEvent[] body, store as thread messages in DB

- [ ] Insert each `agent_output` event as a thread message record
- [ ] Map `ClaudeMessage` fields to thread message columns: `role`, `content`, `type`, `metadata`
- [ ] Store `tool_use` events with tool name and input in metadata
- [ ] Store `tool_result` events with output in metadata
- [ ] Use batch insert for performance (single transaction per request)
- [ ] Handle duplicate events idempotently (use event timestamp + threadId as dedup key)

## T4: Update thread status on completion/error events

- [ ] On `turn_complete` event: set thread status to `awaiting_input`
- [ ] On `error` event: set thread status to `error`, store error details
- [ ] On `status_change` event: update thread status accordingly
- [ ] Validate status transitions (don't go from `completed` to `working`)
- [ ] Log status transitions for debugging

## T5: Capture session_id from result events, store on thread record

- [ ] Extract `sessionId` from `turn_complete` and `result` events
- [ ] Update thread record with `sessionId` for session continuity
- [ ] `sessionId` enables `--resume` on subsequent messages in the same thread
- [ ] Handle case where sessionId is already set (update only if different)
