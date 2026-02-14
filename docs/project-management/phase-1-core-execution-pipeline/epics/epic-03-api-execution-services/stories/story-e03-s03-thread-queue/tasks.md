# E03-S03: Tasks

## T1: Create `apps/api/src/services/queue.ts` -- poll for queued threads

- [x] Create `ThreadQueueProcessor` class
- [x] Implement polling loop: query threads with `status = 'queued'` ordered by `createdAt`
- [x] Poll interval: 2 seconds (configurable)
- [x] Use database-level locking to prevent duplicate processing (SELECT FOR UPDATE SKIP LOCKED)
- [x] Transition thread status from `queued` to `booting` on dequeue
- [x] Start processor on API server startup
- [x] Implement graceful shutdown (finish current work, stop polling)

## T2: Implement per-workspace concurrency limits

- [x] Configure max concurrent executions per workspace (default: 3)
- [x] Count currently `booting` or `working` threads per workspace
- [x] Skip workspace if at concurrency limit
- [x] Process threads from other workspaces while one is at limit
- [ ] Make limits configurable per workspace (stored in workspace settings)
- [x] Log when threads are waiting due to concurrency limits

## T3: Implement sandbox creation rate limiting

- [x] Rate limit sandbox creation to prevent API abuse (max 5 per minute per workspace)
- [x] Use token bucket algorithm for rate limiting
- [x] Queue requests that exceed rate limit (don't reject)
- [x] Log rate limiting events for observability
- [ ] Separate rate limits for different providers (Docker vs E2B)

## T4: Implement full flow: dequeue -> boot sandbox -> send message to daemon

- [x] Dequeue thread and extract: message, repository, workspace context
- [x] Call `sandboxManager.getOrCreateSandbox()` to provision sandbox
- [x] Update thread status to `booting` during sandbox provisioning
- [x] Once sandbox is ready, send message to daemon via Unix socket
- [x] Update thread status to `working` once agent starts
- [x] Handle the case where thread already has a session_id (use --resume)
- [x] Generate daemon token for this execution and store on thread

## T5: Implement retry with backoff for failed boots

- [x] Retry sandbox boot up to 3 times with exponential backoff
- [x] Wait 5s, 15s, 45s between retries
- [x] On each retry, log attempt number and error
- [x] Different retry behavior for different error types:
  - [x] Network errors: retry
  - [x] Auth errors: fail immediately
  - [x] Resource limit errors: wait longer, then retry
- [x] Update thread status to `error` after all retries exhausted

## T6: Implement dead letter queue for permanently failed threads

- [x] Mark threads as `failed` after all retries exhausted
- [x] Store failure reason and error details on thread record
- [x] Add `failedAt` timestamp
- [x] Create API endpoint to query failed threads: `GET /api/threads/failed`
- [x] Create API endpoint to retry failed threads: `POST /api/threads/:id/retry`
- [x] Implement manual retry that resets thread to `queued`
