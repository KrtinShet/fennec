# ADR: Domain Service Split — 3-Process Architecture

> **Status:** Accepted / **Implemented**
> **Date:** 2026-02-19
> **Deciders:** Fennec core team
> **Relates to:** E41 (Domain Service Split), E39 (Event-Driven Architecture), E40 (Daemon Gateway)

---

## Context

The Fennec API server (`apps/api/`) is a monolith that handles everything: user-facing CRUD, authentication, WebSocket connections, task queue processing, turn processing, sandbox lifecycle management, context compilation, cost calculation, and daemon event ingestion.

This creates several problems:

1. **Latency interference** — CPU-intensive context compilation (assembling system prompts from project data, skills, knowledge docs) blocks the event loop, causing latency spikes on user-facing endpoints.
2. **Scaling constraints** — Execution workloads (queue processing, sandbox management) and user-facing workloads scale differently. The monolith forces them to scale together.
3. **Deployment coupling** — A bug in the execution engine requires redeploying the entire API, disrupting WebSocket connections and active sessions.
4. **Failure isolation** — An OOM or crash in context compilation takes down the entire server, including the task queue processor mid-execution.

---

## Decision

Split the monolith into **three independently deployable processes** sharing a single PostgreSQL database:

| Process              | Port | Responsibility                                                         |
| -------------------- | ---- | ---------------------------------------------------------------------- |
| **API Server**       | 8889 | User-facing CRUD, auth, WebSocket, webhook ingestion                   |
| **Execution Engine** | 8891 | Queue processing, turn processing, sandbox lifecycle, daemon callbacks |
| **Worker**           | 8892 | Context compilation, cost calculation, future background jobs          |

---

## Alternatives Considered

### Option A: Keep the Monolith (Status Quo)

**Pros:** Simple deployment, no IPC overhead, single codebase.
**Cons:** All the problems listed in Context remain. Context compilation blocks user requests. Cannot scale execution independently. Single point of failure.

**Verdict:** Rejected. The latency interference and scaling constraints are already causing real issues.

### Option B: 2-Process Split (API + Execution)

Split into API Server and a combined Execution+Worker process.

**Pros:** Simpler than 3 processes. Fewer IPC channels to manage.
**Cons:** Context compilation still shares resources with queue/turn processing. A CPU-heavy context compilation can delay task dispatch. The execution engine has real-time latency requirements (daemon events must be processed quickly); bundling background work into it undermines that.

**Verdict:** Rejected. The Execution Engine needs to be responsive to daemon callbacks and queue events. Background CPU work (context compilation, cost aggregation) should not compete for its resources.

### Option C: Microservices (5+ services)

Split each domain into its own service: TaskService, ThreadService, SandboxService, BillingService, etc.

**Pros:** Maximum isolation and independent scaling per domain.
**Cons:** Massive operational overhead for a small team. Network latency between services for operations that currently share in-process function calls. Distributed transaction complexity (task status + thread status + sandbox status must be consistent). Each service needs its own DB pool, health checks, deployment, monitoring. Data locality problems — a single user action (e.g., "start sprint") touches tasks, threads, sandboxes, and the queue.

**Verdict:** Rejected. Operational complexity is disproportionate to team size. The 3-process split captures 90% of the isolation benefit at 30% of the complexity.

### Option D: 3-Process Split (Selected)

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

## Shared Concerns

### Structured Logging

All three processes use the same log format for aggregation:

```json
{
  "level": "info",
  "process": "api-server|execution-engine|worker",
  "traceId": "uuid",
  "timestamp": "2026-02-19T12:00:00.000Z",
  "message": "Task queued",
  "data": { "taskId": "uuid", "workspaceId": "uuid" }
}
```

The `process` field identifies the source. The `traceId` propagates across process boundaries via pg NOTIFY payloads, enabling end-to-end request tracing.

### Trace ID Propagation

1. API Server generates a `traceId` on incoming user requests.
2. When the API Server sends a pg NOTIFY, it includes the `traceId` in the payload.
3. The Execution Engine and Worker extract the `traceId` and include it in all subsequent log entries and downstream NOTIFY payloads.

### Health Check Contract

Every process exposes:

| Endpoint  | Method | Response (healthy)                              | Response (unhealthy)                               |
| --------- | ------ | ----------------------------------------------- | -------------------------------------------------- |
| `/health` | GET    | `200 { "status": "ok", "uptime": N }`           | `503 { "status": "error" }`                        |
| `/ready`  | GET    | `200 { "status": "ok", "dependencies": {...} }` | `503 { "status": "error", "dependencies": {...} }` |

The `/ready` endpoint checks database connectivity. K8s uses `/health` for liveness probes and `/ready` for readiness probes.

---

## When to Add a 4th Process

The 3-process split is designed to be sufficient for the near term. A 4th process would be warranted if:

1. **Webhook delivery volume grows** — If outbound webhook delivery (Slack, GitHub, custom URLs) becomes high-volume with complex retry logic, it should be extracted from the Worker into a dedicated **Webhook Dispatcher** to avoid starving context compilation.

2. **Analytics/reporting becomes heavy** — If real-time dashboards or reporting queries become expensive enough to impact Worker performance, a dedicated **Analytics Service** with its own read replica would be appropriate.

3. **Multi-tenant isolation** — If specific workspaces need dedicated execution engines (e.g., enterprise customers with SLA guarantees), dedicated per-tenant Execution Engine instances would be deployed.

**Signal to watch:** If the Worker's pg LISTEN handler queue depth grows consistently (events backing up because context compilation or cost calculation is slow), that is the signal to split.

---

## Migration Strategy

The split is implemented incrementally across E41-S02 through E41-S05:

1. **E41-S02:** Extract Execution Engine — move queue, turn-processor, sandbox-manager, daemon-event into `apps/execution/`. The API Server stops running these on startup.
2. **E41-S03:** Extract Worker — move context-compiler and cost calculation into `apps/worker/`. The Execution Engine calls Worker via pg NOTIFY instead of direct function calls.
3. **E41-S04:** Wire inter-service communication — implement all pg NOTIFY channels, add polling fallbacks, add health monitoring between processes.
4. **E41-S05:** Add health checks, Docker Compose multi-service config, and K8s manifests.

During migration, a **compatibility mode** allows running everything in a single process (the current monolith) for simpler local development. This is achieved by checking an env var:

```bash
FENNEC_DEPLOYMENT_MODE=monolith  # default, runs everything in one process
FENNEC_DEPLOYMENT_MODE=split     # runs as three separate processes
```

---

## Env Vars per Process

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
