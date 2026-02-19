# 11. Operational Architecture

> 3-process domain service split, service boundaries, route distribution, inter-service communication, error handling, and performance baselines.

---

## ADR: Domain Service Split — 3-Process Architecture

> **Status:** Accepted / **Implemented**
> **Date:** 2026-02-19
> **Deciders:** Fennec core team
> **Relates to:** E41 (Domain Service Split), E39 (Event-Driven Architecture), E40 (Daemon Gateway)

### Context

The Fennec API server (`apps/api/`) is a monolith that handles everything: user-facing CRUD, authentication, WebSocket connections, task queue processing, turn processing, sandbox lifecycle management, context compilation, cost calculation, and daemon event ingestion.

This creates several problems:

1. **Latency interference** — CPU-intensive context compilation (assembling system prompts from project data, skills, knowledge docs) blocks the event loop, causing latency spikes on user-facing endpoints.
2. **Scaling constraints** — Execution workloads (queue processing, sandbox management) and user-facing workloads scale differently. The monolith forces them to scale together.
3. **Deployment coupling** — A bug in the execution engine requires redeploying the entire API, disrupting WebSocket connections and active sessions.
4. **Failure isolation** — An OOM or crash in context compilation takes down the entire server, including the task queue processor mid-execution.

### Decision

Split the monolith into **three independently deployable processes** sharing a single PostgreSQL database:

| Process              | Port | Responsibility                                                         |
| -------------------- | ---- | ---------------------------------------------------------------------- |
| **API Server**       | 8889 | User-facing CRUD, auth, WebSocket, webhook ingestion                   |
| **Execution Engine** | 8891 | Queue processing, turn processing, sandbox lifecycle, daemon callbacks |
| **Worker**           | 8892 | Context compilation, cost calculation, future background jobs          |

### Alternatives Considered

#### Option A: Keep the Monolith (Status Quo)

**Pros:** Simple deployment, no IPC overhead, single codebase.
**Cons:** All the problems listed in Context remain. Context compilation blocks user requests. Cannot scale execution independently. Single point of failure.

**Verdict:** Rejected. The latency interference and scaling constraints are already causing real issues.

#### Option B: 2-Process Split (API + Execution)

Split into API Server and a combined Execution+Worker process.

**Pros:** Simpler than 3 processes. Fewer IPC channels to manage.
**Cons:** Context compilation still shares resources with queue/turn processing. A CPU-heavy context compilation can delay task dispatch. The execution engine has real-time latency requirements (daemon events must be processed quickly); bundling background work into it undermines that.

**Verdict:** Rejected. The Execution Engine needs to be responsive to daemon callbacks and queue events. Background CPU work (context compilation, cost aggregation) should not compete for its resources.

#### Option C: Microservices (5+ services)

Split each domain into its own service: TaskService, ThreadService, SandboxService, BillingService, etc.

**Pros:** Maximum isolation and independent scaling per domain.
**Cons:** Massive operational overhead for a small team. Network latency between services for operations that currently share in-process function calls. Distributed transaction complexity (task status + thread status + sandbox status must be consistent). Each service needs its own DB pool, health checks, deployment, monitoring. Data locality problems — a single user action (e.g., "start sprint") touches tasks, threads, sandboxes, and the queue.

**Verdict:** Rejected. Operational complexity is disproportionate to team size. The 3-process split captures 90% of the isolation benefit at 30% of the complexity.

#### Option D: 3-Process Split (Selected)

**Pros:**

- Clean separation along execution boundaries (request-response vs long-running vs background).
- API Server stays fast — no CPU-heavy work, just CRUD + WebSocket.
- Execution Engine is dedicated to dispatch latency — nothing competes with queue/turn processing.
- Worker absorbs all background CPU work — context compilation, cost calculation, future webhook delivery.
- Shared PostgreSQL means no distributed transactions; consistency via single DB.
- pg LISTEN/NOTIFY for IPC — zero infrastructure dependencies beyond Postgres.
- Can scale each process independently (e.g., 2 API Server replicas, 1 Execution Engine, 1 Worker).

**Cons:**

- Three processes to monitor and deploy.
- Shared code must be extracted to a common package.
- pg NOTIFY has a payload size limit (8000 bytes) — payloads must stay small (entity IDs only).

**Verdict:** Selected. Best tradeoff between isolation, simplicity, and operational cost.

### When to Add a 4th Process

The 3-process split is designed to be sufficient for the near term. A 4th process would be warranted if:

1. **Webhook delivery volume grows** — If outbound webhook delivery (Slack, GitHub, custom URLs) becomes high-volume with complex retry logic, it should be extracted from the Worker into a dedicated **Webhook Dispatcher** to avoid starving context compilation.

2. **Analytics/reporting becomes heavy** — If real-time dashboards or reporting queries become expensive enough to impact Worker performance, a dedicated **Analytics Service** with its own read replica would be appropriate.

3. **Multi-tenant isolation** — If specific workspaces need dedicated execution engines (e.g., enterprise customers with SLA guarantees), dedicated per-tenant Execution Engine instances would be deployed.

**Signal to watch:** If the Worker's pg LISTEN handler queue depth grows consistently (events backing up because context compilation or cost calculation is slow), that is the signal to split.

### Migration Strategy

The split is implemented incrementally across E41-S02 through E41-S05:

1. **E41-S02:** Extract Execution Engine — move queue, turn-processor, sandbox-manager, daemon-event into `apps/execution/`. The API Server stops running these on startup.
2. **E41-S03:** Extract Worker — move context-compiler and cost calculation into `apps/worker/`. The Execution Engine calls Worker via pg NOTIFY instead of direct function calls.
3. **E41-S04:** Wire inter-service communication — implement all pg NOTIFY channels, add polling fallbacks, add health monitoring between processes.
4. **E41-S05:** Add health checks, Docker Compose multi-service config, and K8s manifests.

During migration, a **compatibility mode** allows running everything in a single process (the current monolith) for simpler local development:

```bash
FENNEC_DEPLOYMENT_MODE=monolith  # default, runs everything in one process
FENNEC_DEPLOYMENT_MODE=split     # runs as three separate processes
```

---

## Service Boundary Map

> Maps every file in `apps/api/src/` to its destination process after the domain service split (E41).
> Status: **Implemented** — `apps/execution/`, `apps/gateway/`, and `apps/worker/` are live.

### API Server (`apps/api/`)

Handles all user-facing HTTP requests, authentication, WebSocket connections, and webhook ingestion.

| File                            | Purpose                                   | Notes                                                   |
| ------------------------------- | ----------------------------------------- | ------------------------------------------------------- |
| `services/workspace.ts`         | Workspace CRUD                            |                                                         |
| `services/project.ts`           | Project CRUD                              |                                                         |
| `services/thread.ts`            | Thread CRUD + status queries              | Execution dispatch moves out                            |
| `services/conversation.ts`      | Conversation CRUD + message management    |                                                         |
| `services/billing.ts`           | Subscription & credit CRUD, usage reports | Cost calculation logic splits to Worker                 |
| `services/stripe.ts`            | Stripe payment integration                |                                                         |
| `services/budget.ts`            | Budget management & enforcement           |                                                         |
| `services/sprint.ts`            | Sprint CRUD                               |                                                         |
| `services/task.ts`              | Task CRUD (create, update, list)          | Execution/queuing moves out                             |
| `services/activity.ts`          | Activity log queries                      |                                                         |
| `services/dashboard.ts`         | Dashboard aggregation queries             |                                                         |
| `services/settings.ts`          | Workspace settings CRUD                   |                                                         |
| `services/onboarding.ts`        | Onboarding flow state                     |                                                         |
| `services/credentials.ts`       | Credential vault CRUD                     |                                                         |
| `services/environment.ts`       | Environment variable management           |                                                         |
| `services/mcp-config.ts`        | MCP server config CRUD                    |                                                         |
| `services/setup-script.ts`      | Sandbox setup script CRUD                 |                                                         |
| `services/skills.ts`            | Skills CRUD                               |                                                         |
| `services/skills-resolver.ts`   | Skill resolution logic                    | Also used by Worker (context compiler)                  |
| `services/knowledge.ts`         | Knowledge document CRUD                   |                                                         |
| `services/personas.ts`          | Persona CRUD                              |                                                         |
| `services/flow.ts`              | Flow definition CRUD                      |                                                         |
| `services/automation.ts`        | Automation rule CRUD + evaluation         |                                                         |
| `services/webhook-flow.ts`      | Webhook-flow mapping CRUD                 |                                                         |
| `services/repository.ts`        | Repository link CRUD                      |                                                         |
| `services/github.ts`            | GitHub API integration                    |                                                         |
| `services/github-webhook.ts`    | GitHub webhook event processing           | Ingests events, may pg NOTIFY execution                 |
| `services/telegram-response.ts` | Telegram response formatting              |                                                         |
| `services/metrics.ts`           | Prometheus metrics collection             |                                                         |
| `services/pr-content.ts`        | PR description generation                 |                                                         |
| `services/pr-manager.ts`        | PR lifecycle management                   |                                                         |
| `services/branch-naming.ts`     | Branch name generation                    |                                                         |
| `services/commit-message.ts`    | Commit message generation                 |                                                         |
| `services/git-operations.ts`    | Git operation helpers                     |                                                         |
| `services/template-applier.ts`  | Template rendering                        |                                                         |
| `services/integrations/`        | Integration management (Slack, Telegram)  |                                                         |
| `services/thread-status.ts`     | Thread status transitions + WS broadcast  | **Shared**: API Server writes, Execution Engine imports |

**Routes kept in API Server:** All routes in `routes/` except `daemon-event.ts` and `thread-queue.ts`.

**Shared libraries kept in API Server:**

- `lib/db.ts` — DB connection (each process has its own instance)
- `lib/errors.ts` — Error classes
- `lib/realtime.ts` — WebSocket handler (API Server only)
- `lib/event-bus.ts` — pg LISTEN/NOTIFY client (each process has its own instance)
- `lib/sentry.ts` — Error tracking
- `lib/workspace-auth.ts` — Workspace auth helpers
- `lib/resolve-repo-credentials.ts` — Credential resolution (also used by Execution Engine)
- `middleware/auth.ts` — Session auth (API Server only)
- `middleware/error-handler.ts` — Error handler
- `middleware/request-metrics.ts` — Request metrics

### Execution Engine (`apps/execution/`)

Owns the entire execution lifecycle: polling queues, processing turns, managing sandboxes, and receiving daemon callbacks.

| File                             | Purpose                                                | Notes                                             |
| -------------------------------- | ------------------------------------------------------ | ------------------------------------------------- |
| `services/queue.ts`              | `ThreadQueueProcessor` — task queue polling & dispatch | Core execution loop                               |
| `services/turn-processor.ts`     | `TurnProcessor` — conversational turn dispatch         | Core execution loop                               |
| `services/sandbox-manager.ts`    | Sandbox provisioning, hibernation, cleanup             | Full lifecycle management                         |
| `services/execution-context.ts`  | Execution context create/acquire/release               | Lock management for concurrent access             |
| `services/daemon-event.ts`       | Process daemon callback events                         | Message ingestion, cost recording, status updates |
| `services/daemon-event.utils.ts` | Daemon event parsing utilities                         |                                                   |
| `services/thread-status.ts`      | Thread status transitions                              | **Shared**: imported by both API and Execution    |
| `services/task-cascade.ts`       | Dependency cascade after task completion               | Triggered post-execution                          |
| `services/sprint-executor.ts`    | Sprint execution: queue eligible tasks                 | Bridges sprint → task queue                       |
| `services/flow-engine.ts`        | Flow execution engine                                  | Orchestrates multi-step flows                     |
| `services/git-checkpoint.ts`     | Git checkpoint creation after execution                |                                                   |

**Routes moved to Execution Engine:**

- `routes/daemon-event.ts` — Daemon token auth, receives execution callbacks
- `routes/thread-queue.ts` — Queue status/control endpoints (optional, could remain in API)

**Shared dependencies imported by Execution Engine:**

- `lib/db.ts` (own pool)
- `lib/event-bus.ts` (own LISTEN/NOTIFY connection)
- `lib/errors.ts`
- `lib/resolve-repo-credentials.ts`
- `@fennec/daemon/shared`, `@fennec/daemon/runtime` — Unix socket communication
- `@fennec/sandbox` — Sandbox provider abstraction

### Worker (`apps/worker/`)

Handles CPU-intensive background processing that should not block user-facing requests or execution dispatch.

| File                            | Purpose                                | Notes                                        |
| ------------------------------- | -------------------------------------- | -------------------------------------------- |
| `services/context-compiler.ts`  | Compile system prompt + context        | CPU-intensive: DB reads + string assembly    |
| `services/skills-resolver.ts`   | Resolve skills for context compilation | Dependency of context-compiler               |
| `services/cost.ts`              | Cost aggregation & calculation         | Read-heavy queries, reporting                |
| `services/billing.ts` (partial) | Usage metering, credit consumption     | Only the `recordUsage`/`deductCredits` parts |

**Future additions:**

- Webhook delivery service (outbound HTTP with retries)
- Notification dispatch (email, Slack, Telegram digests)
- Analytics aggregation

### Files That Need Splitting

| File                  | API Server keeps                                                     | Worker receives                                 |
| --------------------- | -------------------------------------------------------------------- | ----------------------------------------------- |
| `services/billing.ts` | `getSubscription`, `getCredits`, `getUsageReport`, `getUsageSummary` | `recordUsage`, `deductCredits`, `calculateCost` |

### Files Shared Across Processes

These files contain logic needed by multiple processes. They will be extracted to a shared package (`packages/api-shared/`) or duplicated with clear ownership:

| File                              | Used by                      | Strategy                                              |
| --------------------------------- | ---------------------------- | ----------------------------------------------------- |
| `services/thread-status.ts`       | API Server, Execution Engine | Extract to `packages/api-shared/`                     |
| `services/skills-resolver.ts`     | API Server, Worker           | Extract to `packages/api-shared/`                     |
| `lib/resolve-repo-credentials.ts` | API Server, Execution Engine | Extract to `packages/api-shared/`                     |
| `lib/db.ts`                       | All three                    | Each process creates its own pool instance            |
| `lib/errors.ts`                   | All three                    | Extract to `packages/api-shared/`                     |
| `lib/event-bus.ts`                | All three                    | Each process creates its own LISTEN/NOTIFY connection |

### Package Dependencies

All three processes depend on shared packages that remain unchanged:

| Package            | API Server | Execution Engine | Worker          |
| ------------------ | ---------- | ---------------- | --------------- |
| `@fennec/db`       | Yes        | Yes              | Yes             |
| `@fennec/types`    | Yes        | Yes              | Yes             |
| `@fennec/utils`    | Yes        | Yes              | Yes             |
| `@fennec/auth`     | Yes        | No               | No              |
| `@fennec/realtime` | Yes        | Yes (event bus)  | Yes (event bus) |
| `@fennec/sandbox`  | No\*       | Yes              | No              |
| `@fennec/daemon`   | No         | Yes              | No              |

\* API Server has sandbox status endpoints but delegates actual lifecycle to Execution Engine.

---

## Route Distribution

### API Server Routes (port 8889)

**Public (no auth):**

- `GET /api/health` — Health check
- `GET /api/ready` — Readiness check (DB ping)
- `POST|GET /api/auth/*` — Better Auth
- `GET /api/ws/health` — WebSocket health
- `ALL /api/ws/*` — WebSocket upgrade / 426
- `GET /api/metrics` — Prometheus scrape
- `/api/cli-auth/*` — CLI browser-based login
- `POST /api/github-webhook` — GitHub webhook (signature auth)
- `POST /api/telegram-webhook` — Telegram webhook (secret token auth)
- `POST /api/billing/webhook` — Stripe webhook (signature auth)

**Protected (session auth):**
All remaining `/api/*` routes (workspace, project, thread, task, sprint, conversation, settings, etc.)

### Execution Engine Routes (port 8891)

**Daemon token auth:**

- `POST /api/daemon-event` — Daemon callback receiver

**Internal (service-to-service or admin):**

- `GET /api/execution/health` — Health check
- `GET /api/execution/ready` — Readiness check
- `GET /api/execution/queue/status` — Queue processor status
- `POST /api/execution/queue/pause` — Pause queue processing
- `POST /api/execution/queue/resume` — Resume queue processing

### Worker Routes (port 8892)

**Internal:**

- `GET /api/worker/health` — Health check
- `GET /api/worker/ready` — Readiness check

Worker is primarily event-driven (pg LISTEN/NOTIFY), not request-driven.

---

## Startup Sequences

### API Server

1. Connect to PostgreSQL (pool size 10)
2. Initialize event bus (pg LISTEN on `api_server:*`)
3. Start Hono HTTP server on port 8889
4. Initialize WebSocket server
5. Register auth middleware and mount routes

### Execution Engine

1. Connect to PostgreSQL (pool size 5)
2. Initialize event bus (pg LISTEN on `execution_engine:*`)
3. Start `ThreadQueueProcessor`
4. Start `TurnProcessor`
5. Start sandbox cleanup schedule
6. Start minimal Hono HTTP server on port 8891 (health + daemon-event)

### Worker

1. Connect to PostgreSQL (pool size 3)
2. Initialize event bus (pg LISTEN on `worker:*`)
3. Start minimal Hono HTTP server on port 8892 (health only)
4. Wait for pg NOTIFY events to trigger work

---

## Inter-Service Communication: pg LISTEN/NOTIFY

### Why pg NOTIFY?

- **Zero infrastructure:** No Redis, RabbitMQ, or Kafka needed. Postgres is already deployed.
- **Guaranteed delivery order:** NOTIFY messages are delivered in transaction commit order.
- **Transactional:** A NOTIFY sent inside a transaction is only delivered if the transaction commits.
- **Low latency:** Sub-millisecond delivery within a single Postgres instance.

### Limitations

- **At-most-once delivery:** If a listener is disconnected when a message is sent, it misses it. Mitigated by the execution engine polling as a fallback.
- **Payload size:** 8000 bytes max. We only send entity IDs + metadata, not full payloads.
- **No persistence:** Messages are not stored. Lost on listener disconnect. Polling fallback handles this.

### Channel Naming Convention

Format: `{destination_process}:{event_name}`

The destination process is the one that LISTENS on the channel. The sender can be any process.

| Channel                         | Sender           | Listener         | Trigger                                            |
| ------------------------------- | ---------------- | ---------------- | -------------------------------------------------- |
| `execution_engine:task_queued`  | API Server       | Execution Engine | Task status changed to `queued`                    |
| `execution_engine:turn_pending` | API Server       | Execution Engine | New thread turn created with status `pending`      |
| `worker:compile_context`        | Execution Engine | Worker           | Execution needs compiled context before dispatch   |
| `worker:calculate_cost`         | Execution Engine | Worker           | Execution completed, calculate and record cost     |
| `api_server:turn_complete`      | Execution Engine | API Server       | Turn processing finished (for WebSocket broadcast) |

### Payload Schemas

All payloads are JSON strings. Keep them minimal — entity IDs + routing metadata only. The listener fetches full data from the DB.

#### `execution_engine:task_queued`

```json
{
  "taskId": "uuid",
  "workspaceId": "uuid",
  "projectId": "uuid",
  "priority": "medium",
  "timestamp": "2026-02-19T12:00:00Z"
}
```

#### `execution_engine:turn_pending`

```json
{
  "turnId": "uuid",
  "threadId": "uuid",
  "workspaceId": "uuid",
  "timestamp": "2026-02-19T12:00:00Z"
}
```

#### `worker:compile_context`

```json
{
  "requestId": "uuid",
  "threadId": "uuid",
  "workspaceId": "uuid",
  "projectId": "uuid",
  "personaId": "uuid|null",
  "replyChannel": "execution_engine:context_ready",
  "timestamp": "2026-02-19T12:00:00Z"
}
```

The `replyChannel` tells the worker where to send the compiled context reference when done.

#### `worker:calculate_cost`

```json
{
  "executionId": "uuid",
  "threadId": "uuid",
  "workspaceId": "uuid",
  "inputTokens": 1500,
  "outputTokens": 800,
  "model": "sonnet",
  "timestamp": "2026-02-19T12:00:00Z"
}
```

#### `api_server:turn_complete`

```json
{
  "turnId": "uuid",
  "threadId": "uuid",
  "workspaceId": "uuid",
  "status": "completed",
  "timestamp": "2026-02-19T12:00:00Z"
}
```

### Listener Registration

Each process registers listeners on startup:

```typescript
// Execution Engine startup
const bus = getEventBus();
await bus.connect();
bus.subscribe("execution_engine:task_queued", handleTaskQueued);
bus.subscribe("execution_engine:turn_pending", handleTurnPending);
bus.subscribe("execution_engine:context_ready", handleContextReady);

// Worker startup
bus.subscribe("worker:compile_context", handleCompileContext);
bus.subscribe("worker:calculate_cost", handleCalculateCost);

// API Server startup
bus.subscribe("api_server:turn_complete", handleTurnComplete);
```

---

## DB Connection Pool Strategy

All three processes connect to the same PostgreSQL instance using `DATABASE_URL`. Each creates its own connection pool with a size appropriate to its workload.

| Process          | Pool Size | Rationale                                                                          |
| ---------------- | --------- | ---------------------------------------------------------------------------------- |
| API Server       | 10        | High concurrency, short-lived queries (CRUD, auth checks)                          |
| Execution Engine | 5         | Moderate concurrency, mixed short + long queries (status updates during execution) |
| Worker           | 3         | Low concurrency, longer-running queries acceptable (aggregations, batch reads)     |

**Total connections:** 10 + 5 + 3 + 2 (Drizzle Studio/admin) = **20**, well within the default PostgreSQL `max_connections` of 100.

Each process creates its own Drizzle ORM instance:

```typescript
// Each process has this in its own lib/db.ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10, // API: 10, Execution: 5, Worker: 3
});

export const db = drizzle(pool);
```

**Scaling note:** When running multiple replicas, multiply pool size by replica count. For 2 API replicas + 1 Execution + 1 Worker: `(10 * 2) + 5 + 3 = 28`. Still well within limits.

---

## Service Discovery

### Development (Local)

Hardcoded env vars in `.env`:

```bash
# API Server (.env)
EXECUTION_ENGINE_URL=http://localhost:8891
# Worker is event-driven, API doesn't call it directly

# Execution Engine (.env)
GATEWAY_URL=http://localhost:8891  # E40 daemon gateway (same process for now)
# Worker is event-driven, Execution Engine notifies via pg NOTIFY

# Worker (.env)
# No outbound service calls — purely event-driven
```

In development, all three processes run on localhost with distinct ports.

### Production (Kubernetes)

DNS-based discovery via K8s Service resources:

```yaml
# k8s/api-server-service.yaml
apiVersion: v1
kind: Service
metadata:
  name: api-server
spec:
  selector:
    app: fennec-api
  ports:
    - port: 8889
      targetPort: 8889

# k8s/execution-engine-service.yaml
apiVersion: v1
kind: Service
metadata:
  name: execution-engine
spec:
  selector:
    app: fennec-execution
  ports:
    - port: 8891
      targetPort: 8891

# k8s/worker-service.yaml
apiVersion: v1
kind: Service
metadata:
  name: worker
spec:
  selector:
    app: fennec-worker
  ports:
    - port: 8892
      targetPort: 8892
```

In production, services resolve via DNS: `http://execution-engine:8891`, `http://worker:8892`.

---

## Health Check Contract

Every process exposes:

| Endpoint  | Method | Response (healthy)                              | Response (unhealthy)                               |
| --------- | ------ | ----------------------------------------------- | -------------------------------------------------- |
| `/health` | GET    | `200 { "status": "ok", "uptime": N }`           | `503 { "status": "error" }`                        |
| `/ready`  | GET    | `200 { "status": "ok", "dependencies": {...} }` | `503 { "status": "error", "dependencies": {...} }` |

The `/ready` endpoint checks database connectivity. K8s uses `/health` for liveness probes and `/ready` for readiness probes.

---

## Cross-Service Error Handling

### Error Categories

All inter-service errors fall into three categories:

#### TRANSIENT

Network blips, lock timeouts, momentary failures that should resolve on immediate retry.

- **Retry strategy**: Max 3 retries, exponential backoff (1s / 3s / 9s)
- **Examples**: TCP connection reset, DNS resolution timeout, database lock timeout
- **Consumer action**: Retry immediately with backoff

#### CAPACITY

The target service is at capacity and cannot accept more work right now.

- **Retry strategy**: Use `retryAfterMs` from the response body
- **HTTP signal**: 429 Too Many Requests with `{ "error": "CAPACITY_EXCEEDED", "retryAfterMs": <ms> }`
- **pg NOTIFY signal**: Not applicable (fire-and-forget)
- **Consumer action**: Re-queue the task/turn with `retryAfter = NOW() + retryAfterMs`

#### FATAL

Invalid payload, auth failure, resource not found. No amount of retrying will fix this.

- **Retry strategy**: None. Mark the entity as failed.
- **HTTP signals**: 400, 401, 403, 404, 422
- **pg NOTIFY signal**: `{ channel, payload, error, timestamp }` on `<requester>:job_failed`
- **Consumer action**: Mark the associated task/turn as `failed` with the error message. Alert via WebSocket.

### Service Error Contracts

#### API Server (port 8889)

**Emits to Execution Engine (via pg NOTIFY):**

- `task_queued` on `fennec:tasks` channel
- `turn_created` on `fennec:turns` channel

**Errors it surfaces to clients:**

- 401 Unauthorized (session expired)
- 403 Forbidden (wrong workspace)
- 422 Validation Error (bad request body)
- 500 Internal Server Error (DB failure)

#### Execution Engine (port 8891)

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

#### Gateway (port 8890)

**Receives from Execution Engine:**

- `POST /execute`: Spawns a Claude CLI process in a sandbox

**Emits to Execution Engine (via HTTP POST):**

- `POST /api/daemon-event`: Result delivery with messages from daemon process

**Errors it emits:**

- 429 `CAPACITY_EXCEEDED` with `{ retryAfterMs }` when max sessions reached
- 401 Unauthorized (invalid gateway token)
- 500 Internal Server Error (process spawn failure)

#### Worker (port 8892)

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

### Trace ID Propagation in Error Handling

All inter-service calls include a trace ID for correlation:

- **HTTP**: `X-Trace-Id` header
- **pg NOTIFY**: `traceId` field in the JSON payload
- **Structured logs**: `traceId` field in all JSON log lines

The trace ID is generated at the API server ingress (if not already present in the incoming request) and propagated through all downstream calls.

---

## Environment Variables per Process

### All Processes (Common)

```bash
DATABASE_URL=postgresql://postgres:postgres@localhost:5434/fennec
NODE_ENV=development|production
LOG_LEVEL=info
SENTRY_DSN=              # optional
```

### API Server

```bash
PORT=8889
CORS_ORIGIN=http://localhost:8888
BETTER_AUTH_SECRET=...
BETTER_AUTH_URL=http://localhost:8888
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...
GITHUB_APP_ID=...
GITHUB_APP_PRIVATE_KEY=...
GITHUB_APP_WEBHOOK_SECRET=...
STRIPE_SECRET_KEY=...
STRIPE_PUBLISHABLE_KEY=...
STRIPE_WEBHOOK_SECRET=...
EXECUTION_ENGINE_URL=http://localhost:8891
TELEGRAM_BOT_TOKEN=...   # optional
```

### Execution Engine

```bash
PORT=8891
DAEMON_SECRET=...
SANDBOX_PROVIDER=docker|e2b
E2B_API_KEY=...           # if provider=e2b
GATEWAY_URL=http://localhost:8891
```

### Worker

```bash
PORT=8892
# No external service URLs needed — purely event-driven via pg NOTIFY
# Reads all data from the shared database
```

---

## Performance Baselines

Expected baseline performance characteristics for each Fennec service process. These targets inform scaling configuration (HPA thresholds, resource limits) and serve as benchmarks for future load testing.

> Note: These baselines are estimates based on architecture analysis, not measured load test results. Actual performance will vary based on payload size, query complexity, and Claude API response times.

### API Server (port 8889)

| Metric          | Baseline Target |
| --------------- | --------------- |
| RPS (sustained) | 200-500         |
| P50 latency     | < 50ms          |
| P99 latency     | < 200ms         |
| Memory (idle)   | ~120MB          |
| Memory (peak)   | ~400MB          |
| CPU (idle)      | < 5%            |

Most routes are lightweight CRUD backed by PostgreSQL with Drizzle ORM. Latency is dominated by database query time. WebSocket connections are long-lived and consume ~10KB per connection.

**Scaling strategy**: CPU-based HPA at 60% utilization. Min 2 replicas for availability, max 10 for burst traffic. Stateless — any replica can serve any request.

### Execution Engine (port 8891)

| Metric                    | Baseline Target |
| ------------------------- | --------------- |
| Concurrent task sessions  | 3 per instance  |
| Concurrent turn sessions  | 2 per instance  |
| P50 task dispatch latency | < 500ms         |
| P99 task dispatch latency | < 2s            |
| Memory (idle)             | ~150MB          |
| Memory (peak)             | ~800MB          |
| CPU (idle)                | < 5%            |

Does not run agent processes directly — dispatches to the gateway. CPU spikes during context compilation and sandbox provisioning. The pg LISTEN/NOTIFY event bus drives real-time dispatch.

**Scaling strategy**: CPU-based HPA at 80% utilization. Min 1, max 5. Each replica independently polls and claims tasks via `FOR UPDATE SKIP LOCKED`, so horizontal scaling is safe.

### Worker (port 8892)

| Metric                             | Baseline Target |
| ---------------------------------- | --------------- |
| Concurrent jobs                    | 5 per instance  |
| P50 job duration (context compile) | < 3s            |
| P99 job duration (context compile) | < 10s           |
| P50 job duration (cost calculate)  | < 500ms         |
| Memory (idle)                      | ~80MB           |
| Memory (peak)                      | ~400MB          |
| CPU (idle)                         | < 3%            |

Context compilation is the heaviest job (fetches project/thread/skill data, assembles system prompt). Cost calculation is lightweight.

**Scaling strategy**: Memory-based HPA at 70% utilization. Min 1, max 3. Each replica listens on the same pg channels — pg distributes notifications round-robin across listeners.

### Gateway (port 8890)

| Metric                        | Baseline Target                  |
| ----------------------------- | -------------------------------- |
| Max concurrent agent sessions | 10 per instance                  |
| Memory per session            | ~50-200MB (Claude CLI process)   |
| P50 session startup           | < 2s                             |
| P99 session startup           | < 5s                             |
| Memory (idle)                 | ~100MB                           |
| Memory (peak)                 | ~2GB (10 sessions)               |
| CPU per session               | ~10-30% during active generation |

Spawns Claude CLI child processes. Each session is a long-running process (minutes to hours). Memory and CPU scale linearly with active sessions. The gateway is the most resource-intensive service.

**Scaling strategy**: No HPA (manual scaling recommended). Each gateway instance has a fixed `GATEWAY_MAX_SESSIONS` limit. Add replicas based on expected concurrent agent sessions. Session affinity is not required — each request carries its own routing info.

### Database (PostgreSQL)

| Metric                      | Baseline Target |
| --------------------------- | --------------- |
| Max connections             | 100 (default)   |
| Connection pool per service | 10-20           |
| P50 query latency           | < 5ms           |
| P99 query latency           | < 50ms          |

All services connect to the same PostgreSQL instance. Connection pooling (via Drizzle/pg) keeps connection counts manageable. LISTEN/NOTIFY channels add 1 persistent connection per listener.

Gateway memory is the primary scaling constraint — each Claude CLI process is memory-heavy. Future work: run k6 or Artillery load tests to validate and refine these numbers.
