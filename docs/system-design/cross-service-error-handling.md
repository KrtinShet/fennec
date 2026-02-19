# Cross-Service Error Handling Contract

## Error Categories

All inter-service errors fall into three categories:

### TRANSIENT

Network blips, lock timeouts, momentary failures that should resolve on immediate retry.

- **Retry strategy**: Max 3 retries, exponential backoff (1s / 3s / 9s)
- **Examples**: TCP connection reset, DNS resolution timeout, database lock timeout
- **Consumer action**: Retry immediately with backoff

### CAPACITY

The target service is at capacity and cannot accept more work right now.

- **Retry strategy**: Use `retryAfterMs` from the response body
- **HTTP signal**: 429 Too Many Requests with `{ "error": "CAPACITY_EXCEEDED", "retryAfterMs": <ms> }`
- **pg NOTIFY signal**: Not applicable (fire-and-forget)
- **Consumer action**: Re-queue the task/turn with `retryAfter = NOW() + retryAfterMs`

### FATAL

Invalid payload, auth failure, resource not found. No amount of retrying will fix this.

- **Retry strategy**: None. Mark the entity as failed.
- **HTTP signals**: 400, 401, 403, 404, 422
- **pg NOTIFY signal**: `{ channel, payload, error, timestamp }` on `<requester>:job_failed`
- **Consumer action**: Mark the associated task/turn as `failed` with the error message. Alert via WebSocket.

## Service Error Contracts

### API Server (port 8889)

**Emits to Execution Engine (via pg NOTIFY):**

- `task_queued` on `fennec:tasks` channel
- `turn_created` on `fennec:turns` channel

**Errors it surfaces to clients:**

- 401 Unauthorized (session expired)
- 403 Forbidden (wrong workspace)
- 422 Validation Error (bad request body)
- 500 Internal Server Error (DB failure)

### Execution Engine (port 8891)

**Emits to Gateway (via HTTP POST):**

- `POST /execute` with `ExecutionRequest` body
- `POST /stop` with `{ requestId, threadId, threadChatId }`

**Handles from Gateway:**

- `CAPACITY_EXCEEDED` (429): Re-queues the task with `retryAfter = NOW() + retryAfterMs`
- HTTP 5xx: Retries up to 3 times with exponential backoff (5s / 15s / 45s)
- HTTP 401/403: Marks the task as `failed` (auth error, no retry)

**Emits to Worker (via pg NOTIFY):**

- `worker:compile_context` for context compilation delegation

**Handles from Worker:**

- `execution_engine:job_failed`: Marks the associated task/turn as `failed` with error from payload

### Gateway (port 8890)

**Receives from Execution Engine:**

- `POST /execute`: Spawns a Claude CLI process in a sandbox

**Emits to Execution Engine (via HTTP POST):**

- `POST /api/daemon-event`: Result delivery with messages from daemon process

**Errors it emits:**

- 429 `CAPACITY_EXCEEDED` with `{ retryAfterMs }` when max sessions reached
- 401 Unauthorized (invalid gateway token)
- 500 Internal Server Error (process spawn failure)

### Worker (port 8892)

**Receives from Execution Engine (via pg NOTIFY):**

- `worker:compile_context`: Compile system prompt context
- `worker:calculate_cost`: Calculate execution cost

**Emits on failure:**

- `<requester>:job_failed` via pg NOTIFY: `{ channel, payload, error, timestamp }`
- Never lets unhandled exceptions kill the worker process (all handlers are wrapped in try/catch)

**Error behaviors:**

- Job timeout (default 2 min): Emits `job_failed` with timeout error
- Parse failure: Logs and drops (no retry since payload is malformed)
- Handler exception: Catches, logs, emits `job_failed` to reply channel

## Trace ID Propagation

All inter-service calls include a trace ID for correlation:

- **HTTP**: `X-Trace-Id` header
- **pg NOTIFY**: `traceId` field in the JSON payload
- **Structured logs**: `traceId` field in all JSON log lines

The trace ID is generated at the API server ingress (if not already present in the incoming request) and propagated through all downstream calls.
