# Service Boundary Map

> Maps every file in `apps/api/src/` to its destination process after the domain service split (E41).
> Status: **Implemented** — `apps/execution/`, `apps/gateway/`, and `apps/worker/` are live.

## Overview

The monolithic API server (`apps/api/`) splits into three independent processes:

| Process              | Port | Responsibility                                                         |
| -------------------- | ---- | ---------------------------------------------------------------------- |
| **API Server**       | 8889 | User-facing CRUD, auth, WebSocket, webhook ingestion                   |
| **Execution Engine** | 8891 | Queue processing, turn processing, sandbox lifecycle, daemon callbacks |
| **Worker**           | 8892 | Context compilation, cost calculation, webhook delivery (future)       |

All three share the same PostgreSQL database (separate connection pools) and communicate via `pg LISTEN/NOTIFY`.

---

## Service File Mapping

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

**Routes kept in API Server:**
All routes in `routes/` except `daemon-event.ts` and `thread-queue.ts`.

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

---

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

---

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

---

## Files That Need Splitting

| File                  | API Server keeps                                                     | Worker receives                                 |
| --------------------- | -------------------------------------------------------------------- | ----------------------------------------------- |
| `services/billing.ts` | `getSubscription`, `getCredits`, `getUsageReport`, `getUsageSummary` | `recordUsage`, `deductCredits`, `calculateCost` |

## Files Shared Across Processes

These files contain logic needed by multiple processes. They will be extracted to a shared package (`packages/api-shared/`) or duplicated with clear ownership:

| File                              | Used by                      | Strategy                                              |
| --------------------------------- | ---------------------------- | ----------------------------------------------------- |
| `services/thread-status.ts`       | API Server, Execution Engine | Extract to `packages/api-shared/`                     |
| `services/skills-resolver.ts`     | API Server, Worker           | Extract to `packages/api-shared/`                     |
| `lib/resolve-repo-credentials.ts` | API Server, Execution Engine | Extract to `packages/api-shared/`                     |
| `lib/db.ts`                       | All three                    | Each process creates its own pool instance            |
| `lib/errors.ts`                   | All three                    | Extract to `packages/api-shared/`                     |
| `lib/event-bus.ts`                | All three                    | Each process creates its own LISTEN/NOTIFY connection |

---

## Package Dependencies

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

## Startup Sequence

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
