# Codebase Concerns

**Analysis Date:** 2026-02-14

## Tech Debt

**Retry Mechanism Without Persistent Scheduling:**

- Issue: Queue retry logic in `apps/api/src/services/queue.ts` (lines 320-323) uses a bare `setTimeout()` without persisting retry delay state. If the processor crashes, retries are lost in memory.
- Files: `apps/api/src/services/queue.ts` (handleRetry method)
- Impact: Tasks scheduled for retry after a crash may never execute unless the queue processor restarts and picks up already-queued tasks.
- Fix approach: Store retry delay metadata in task record (e.g., `nextRetryAt` timestamp) instead of relying on setTimeout. Add a dedicated `processRetries()` implementation that queries tasks where `nextRetryAt <= now()`.

**Type Casting With `as any` in Critical Paths:**

- Issue: Multiple critical service and route files use unsafe type assertions (`as any`) that bypass type safety:
  - `apps/api/src/routes/daemon-event.ts` line 80: `body: parseResult.data as any`
  - `apps/api/src/routes/task.ts` lines 18-19: `eq(task.status, status as any)` and `eq(task.priority, priority as any)`
  - `apps/api/src/services/queue.ts` line 190: `(claimed as unknown as Array<...>)`
- Files: `apps/api/src/routes/daemon-event.ts`, `apps/api/src/routes/task.ts`, `apps/api/src/services/queue.ts`, `apps/api/src/services/daemon-event.utils.ts`
- Impact: Weakens type safety for daemon messages, task filtering, and enum conversions. Silent bugs possible if unexpected data structures arrive.
- Fix approach: Create type guards and exhaustive match functions. Define strict types for daemon event payloads. Use Zod validation throughout instead of single entry-point validation.

**Empty Retry Processor Implementation:**

- Issue: `apps/api/src/services/queue.ts` lines 337-342 has an empty `processRetries()` method that does nothing. Comment says retries are handled by re-queuing, but there's no time-based scheduling.
- Files: `apps/api/src/services/queue.ts`
- Impact: Retries rely entirely on setTimeout staying alive. No guarantees tasks are retried if processor restarts.
- Fix approach: Implement proper `processRetries()` that queries tasks with `nextRetryAt` set and past the due time.

**TODO Comments in Production Code:**

- Issue: Incomplete workspace switching feature tracked via TODO comment:
  - `apps/web/src/components/command-bar.tsx` line 420: `// TODO: implement workspace switching with new API`
- Files: `apps/web/src/components/command-bar.tsx`
- Impact: Command bar may not handle multi-workspace scenarios correctly.
- Fix approach: Complete workspace switching implementation or document expected behavior.

**No WebSocket Server Implemented:**

- Issue: Frontend WebSocket client at `apps/web/src/lib/websocket.ts` expects a real-time server at `/ws` endpoint, but no WebSocket server implementation found in `apps/api/src/`.
- Files: `apps/web/src/lib/websocket.ts` (lines 13-27)
- Impact: Real-time updates for threads, tasks, and activities won't work. WebSocket connection attempts will fail silently (client reconnects indefinitely per exponential backoff).
- Fix approach: Implement WebSocket server in API app (Hono supports WebSocket). Connect to queue processor and daemon event service to stream updates.

---

## Security Considerations

**Missing Cross-Workspace Authorization Checks:**

- Risk: API routes don't validate that the authenticated user belongs to the target workspace before returning data. Example:
  - `apps/api/src/routes/task.ts` line 24: `getTasksByProject({ db, projectId, status, priority })` doesn't check if user has access to `projectId`.
  - `apps/api/src/routes/task.ts` line 60: `getTaskById({ db, taskId: id })` returns any task the database has without workspace isolation.
- Files: `apps/api/src/routes/task.ts`, `apps/api/src/routes/project.ts`, `apps/api/src/routes/workspace.ts`, `apps/api/src/routes/thread.ts`
- Current mitigation: Routes exist under authMiddleware which confirms a user exists, but doesn't check workspace membership.
- Recommendations:
  1. Add workspace membership check to authMiddleware or as a separate middleware before domain routes
  2. Pass `userId` and `workspaceId` from context to every service function
  3. Add `AND workspaceId = :workspaceId` to all DB queries in service layer
  4. Create a helper function `ensureWorkspaceAccess()` that throws 403 Forbidden if user not in workspace

**Daemon Token Authentication Vulnerability:**

- Risk: Daemon token is transmitted in plain HTTP headers. If traffic is not over HTTPS, tokens could be intercepted.
- Files: `apps/api/src/routes/daemon-event.ts` lines 33-46 (getDaemonToken), `apps/api/src/services/queue.ts` line 56
- Current mitigation: Timing-safe comparison implemented (`timingSafeEqual` function).
- Recommendations:
  1. Enforce HTTPS in production (require secure cookies, HSTS headers)
  2. Rotate DAEMON_SECRET frequently
  3. Consider using JWT with expiration instead of static secret
  4. Log all daemon token auth failures for intrusion detection

**Unvalidated Message Content from Daemon:**

- Risk: Daemon event messages are parsed with Zod schema validation, but the schema is minimal (just `threadId`, `threadChatId`, `messages` array). Content blocks inside messages are cast without validation:
  - `apps/api/src/services/daemon-event.utils.ts` lines 111-113: `(block as { text: string }).text` assumes structure without validation
- Files: `apps/api/src/services/daemon-event.ts`, `apps/api/src/services/daemon-event.utils.ts`
- Current mitigation: Schema validates basic structure, but message content is not strictly validated.
- Recommendations:
  1. Create detailed Zod schemas for all message block types (text, code, image, etc.)
  2. Use strict `parseOrThrow()` instead of unchecked casting
  3. Add content length limits and sanitization for text blocks
  4. Log invalid message structures for debugging

**Missing Input Validation on Enum Fields:**

- Risk: Task status and priority filters in `apps/api/src/routes/task.ts` lines 18-19 accept arbitrary strings and cast them to enums. Invalid values could bypass filter logic or cause DB errors.
- Files: `apps/api/src/routes/task.ts` (getTasksByProject service)
- Current mitigation: Query string params are loosely typed.
- Recommendations:
  1. Add Zod schema validation for query parameters
  2. Use Zod's `enum()` helper to restrict to valid status/priority values
  3. Fail with 400 Bad Request if invalid enum value provided

---

## Performance Bottlenecks

**No Connection Pooling Validation:**

- Problem: Database connections via Drizzle ORM may not be using connection pooling. Each request creates a new connection.
- Files: `apps/api/src/lib/db.ts`
- Cause: Connection pooling configuration not evident in database setup.
- Improvement path:
  1. Use PostgreSQL pg-pool (already available in pnpm-lock.yaml as postgres@3.4.8)
  2. Configure Drizzle with explicit pool settings (min/max connections)
  3. Monitor pool saturation in production

**Queue Processing Scalability:**

- Problem: Single `ThreadQueueProcessor` instance with DEFAULT_MAX_CONCURRENT=3 and DEFAULT_POLL_INTERVAL_MS=2000. Won't scale to hundreds of concurrent tasks.
- Files: `apps/api/src/services/queue.ts` (lines 12, 53-59)
- Cause: Rate limiter uses in-memory token bucket per workspace; no distributed coordination.
- Improvement path:
  1. Move to Redis-based rate limiting if scaling beyond single instance
  2. Increase MAX_CONCURRENT if CPU/memory permits (test first)
  3. Consider reducing poll interval to 500ms for better responsiveness
  4. Implement per-workspace concurrency limits in DB instead of memory

**WebSocket Message Queue Unbounded:**

- Problem: Frontend WebSocket client's `messageQueue` (line 35 in websocket.ts) has no size limit. Offline clients could queue unlimited messages.
- Files: `apps/web/src/lib/websocket.ts`
- Cause: Queue fills up when client is offline for extended period.
- Improvement path:
  1. Cap queue size at N messages (e.g., 1000)
  2. Drop oldest messages when limit exceeded
  3. Add warning/error callback if queue grows beyond threshold

---

## Fragile Areas

**Sandbox Manager State Synchronization:**

- Files: `apps/api/src/services/sandbox-manager.ts`
- Why fragile: Multiple async operations updating thread sandbox state without atomic transactions. If an update fails mid-operation, sandbox state in DB becomes inconsistent with actual sandbox status.
  - Lines 68-76: Sandbox created, but DB update could fail
  - Lines 86-94: Repository cloned, but DB status update could fail
- Safe modification:
  1. Wrap sandbox creation + DB update in transaction
  2. Add rollback logic if DB update fails (terminate sandbox)
  3. Use `onStatusUpdate` callback pattern consistently for all state changes
- Test coverage: Single integration test (`apps/api/src/__tests__/execution-pipeline.test.ts`) covers happy path only

**Task Execution Error Path:**

- Files: `apps/api/src/services/queue.ts` (executeTask method, lines 207-283)
- Why fragile: Multiple async operations that can fail at different stages:
  - Thread fetch fails → task marked failed
  - Sandbox provisioning fails → retried
  - Daemon communication fails → retried
    But if daemon socket write fails silently, task stays in "running" state forever.
- Safe modification:
  1. Add timeout for daemon communication (currently no timeout)
  2. Mark task back to queued if no daemon response within N seconds
  3. Add health check that verifies daemon connection before attempting sends
- Test coverage: Only one path tested in execution-pipeline.test.ts

**Concurrent Task Claiming Race Condition:**

- Files: `apps/api/src/services/queue.ts` (claimTasks method, lines 164-191)
- Why fragile: Uses raw SQL with `FOR UPDATE SKIP LOCKED`. If Drizzle's query builder executes it incorrectly, could claim same task twice across processors.
- Safe modification:
  1. Add explicit test for concurrent claim attempts
  2. Add unique constraint on task.id + verify idempotency
  3. Consider adding version field for optimistic locking
- Test coverage: No test for concurrent claims

---

## Scaling Limits

**Sandbox Provider Capacity:**

- Current capacity: Docker provider limited to host machine resources (CPU, RAM, disk). E2B provider limited by account tier.
- Limit: Hits resource ceiling when > 50 concurrent sandboxes (estimate).
- Scaling path:
  1. Monitor actual sandbox resource usage
  2. Implement sandbox lifecycle management (hibernate inactive, terminate stale)
  3. Auto-scale sandbox provider (e.g., launch additional E2B projects)
  4. Add request queuing with backpressure (max queue size) instead of rate limiting

**Database Connection Limits:**

- Current capacity: PostgreSQL default max_connections=100, but with connection pooling only 10-20 available per API instance.
- Limit: Saturates at 10-20 concurrent API requests under load.
- Scaling path:
  1. Configure connection pool (min=5, max=20 per instance)
  2. Run multiple API instances behind load balancer
  3. Monitor connection pool exhaustion in logs
  4. Consider read replicas for read-heavy queries

**Rate Limiter Token Bucket In-Memory:**

- Current capacity: WorkspaceRateLimiter holds max 5 tokens per workspace per instance.
- Limit: Only works correctly on single API instance. Multiple instances don't share bucket state.
- Scaling path:
  1. Move to Redis-based rate limiter
  2. Use Redis INCR + EXPIRE for sliding window
  3. Share rate limit state across all API instances

---

## Scaling Challenges

**Daemon Message Delivery Without Persistence:**

- Problem: Daemon event messages are processed immediately and stored in threadMessage table, but if database write fails, message is lost.
- Files: `apps/api/src/services/daemon-event.ts`
- Scaling impact: At scale (100s of threads), message loss becomes more likely.
- Solution: Implement message acknowledgment pattern — daemon waits for DB confirmation before deleting local buffer.

**Task Retry Lost on Restart:**

- Problem: Tasks scheduled for retry via setTimeout are lost if API process crashes.
- Files: `apps/api/src/services/queue.ts` (lines 320-323)
- Scaling impact: At scale, crashes happen more frequently; retry mechanism becomes unreliable.
- Solution: Persist retry time to DB (`nextRetryAt` field on task), query for due tasks on each tick.

---

## Test Coverage Gaps

**Queue Processor Not Tested:**

- What's not tested: Task claiming, retry logic, rate limiting, concurrent execution, error recovery
- Files: `apps/api/src/services/queue.ts` (entire service)
- Risk: Bugs in queue processing go undetected until production. Hard to debug at scale.
- Priority: High — queue processor is critical path for task execution

**Workspace Authorization Not Tested:**

- What's not tested: User cannot access tasks from other workspaces, projects from other workspaces
- Files: `apps/api/src/routes/*.ts` (all domain routes), `apps/api/src/services/*.ts` (all service functions)
- Risk: Cross-workspace data leaks possible but undetected.
- Priority: High — security-critical

**WebSocket Server Not Implemented:**

- What's not tested: Real-time message delivery, reconnection handling, message ordering
- Files: None (server doesn't exist), `apps/web/src/lib/websocket.ts` (client test only)
- Risk: Real-time features fail silently. Users see stale data.
- Priority: High — feature doesn't work

**Daemon Event Message Handling:**

- What's not tested: Invalid message structure, missing fields, oversized payloads, malformed JSON
- Files: `apps/api/src/services/daemon-event.ts`, `apps/api/src/services/daemon-event.utils.ts`
- Risk: Daemon crashes due to unexpected message format, goes unnoticed.
- Priority: Medium — error handling exists but boundaries untested

**Sandbox Manager State Transitions:**

- What's not tested: Concurrent sandbox creation, provisioning failure recovery, hibernation edge cases
- Files: `apps/api/src/services/sandbox-manager.ts`
- Risk: Thread gets stuck in "booting" state if sandbox creation partially fails.
- Priority: Medium — affects user experience but rare

**Error Handler Edge Cases:**

- What's not tested: Non-AppError exceptions (e.g., database connection errors), error message truncation for logs
- Files: `apps/api/src/middleware/error-handler.ts`
- Risk: Error responses leak internal details or fail to format correctly.
- Priority: Low — basic error handling works but edge cases uncovered

---

## Unimplemented Features

**Real-Time Updates (WebSocket Server):**

- Problem: Frontend has WebSocket client implementation but backend has no server to connect to.
- Blocks: Thread message real-time display, task status updates, activity feed, sandbox status streaming
- Impact: Users must refresh page to see updates. No live collaboration.

**Workspace Authorization:**

- Problem: Routes don't check if user is member of workspace before returning data.
- Blocks: Multi-tenant security. Users could access other organizations' data.
- Impact: Critical security issue in production.

---

## Dependencies at Risk

**Better Auth Security Updates:**

- Risk: Better Auth is beta library. Future versions may break session API.
- Impact: Session-based authentication depends on specific API shape.
- Migration plan: Pin version, monitor releases, test pre-upgrade in staging

**Drizzle ORM Raw SQL:**

- Risk: Raw SQL queries bypass ORM safety. If query building changes, tests won't catch it.
- Impact: Queue's `claimTasks` method uses raw SQL for `SELECT FOR UPDATE SKIP LOCKED`.
- Migration plan: Monitor Drizzle docs for ORM-level support, refactor when available.

**Zod Version Upgrade:**

- Risk: Minor version bumps may change error message format or validation behavior.
- Impact: Error handling in routes depends on exact Zod error shape.
- Migration plan: Pin major version, test error paths after upgrades.

---

## Known Architectural Debt

**Timing-Safe Comparison Implementation:**

- Problem: `apps/api/src/routes/daemon-event.ts` lines 24-31 attempts timing-safe comparison but has a bug: it compares `Buffer.from(a)` with `Buffer.from(a)` (same buffer twice) instead of `Buffer.from(a)` with `Buffer.from(b)` on line 27.
- Files: `apps/api/src/routes/daemon-event.ts`
- Impact: Timing attack possible. Daemon tokens could be brute-forced with statistical analysis of response times.
- Fix: Change line 27 to `crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));`

**Missing Explicit Null Handling:**

- Problem: Thread sandbox state can be partially null. Code assumes if `sandboxId` exists, `sandboxProvider` also exists, but schema allows independent nullability.
- Files: `apps/api/src/services/sandbox-manager.ts` lines 155, 181, 242
- Impact: If schema is violated, optional chaining masks real errors.
- Fix: Add check for both `sandboxId && sandboxProvider` before operations, or add DB constraint.

---

_Concerns audit: 2026-02-14_
