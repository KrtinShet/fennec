# E03-S03: Tasks

## T1: Create `apps/api/src/services/queue.ts` -- poll for queued threads

- [ ] Create `ThreadQueueProcessor` class
- [ ] Implement polling loop: query threads with `status = 'queued'` ordered by `createdAt`
- [ ] Poll interval: 2 seconds (configurable)
- [ ] Use database-level locking to prevent duplicate processing (SELECT FOR UPDATE SKIP LOCKED)
- [ ] Transition thread status from `queued` to `booting` on dequeue
- [ ] Start processor on API server startup
- [ ] Implement graceful shutdown (finish current work, stop polling)

## T2: Implement per-workspace concurrency limits

- [ ] Configure max concurrent executions per workspace (default: 3)
- [ ] Count currently `booting` or `working` threads per workspace
- [ ] Skip workspace if at concurrency limit
- [ ] Process threads from other workspaces while one is at limit
- [ ] Make limits configurable per workspace (stored in workspace settings)
- [ ] Log when threads are waiting due to concurrency limits

## T3: Implement sandbox creation rate limiting

- [ ] Rate limit sandbox creation to prevent API abuse (max 5 per minute per workspace)
- [ ] Use token bucket algorithm for rate limiting
- [ ] Queue requests that exceed rate limit (don't reject)
- [ ] Log rate limiting events for observability
- [ ] Separate rate limits for different providers (Docker vs E2B)

## T4: Implement full flow: dequeue -> boot sandbox -> send message to daemon

- [ ] Dequeue thread and extract: message, repository, workspace context
- [ ] Call `sandboxManager.getOrCreateSandbox()` to provision sandbox
- [ ] Update thread status to `booting` during sandbox provisioning
- [ ] Once sandbox is ready, send message to daemon via Unix socket
- [ ] Update thread status to `working` once agent starts
- [ ] Handle the case where thread already has a session_id (use --resume)
- [ ] Generate daemon token for this execution and store on thread

## T5: Implement retry with backoff for failed boots

- [ ] Retry sandbox boot up to 3 times with exponential backoff
- [ ] Wait 5s, 15s, 45s between retries
- [ ] On each retry, log attempt number and error
- [ ] Different retry behavior for different error types:
  - [ ] Network errors: retry
  - [ ] Auth errors: fail immediately
  - [ ] Resource limit errors: wait longer, then retry
- [ ] Update thread status to `error` after all retries exhausted

## T6: Implement dead letter queue for permanently failed threads

- [ ] Mark threads as `failed` after all retries exhausted
- [ ] Store failure reason and error details on thread record
- [ ] Add `failedAt` timestamp
- [ ] Create API endpoint to query failed threads: `GET /api/threads/failed`
- [ ] Create API endpoint to retry failed threads: `POST /api/threads/:id/retry`
- [ ] Implement manual retry that resets thread to `queued`
