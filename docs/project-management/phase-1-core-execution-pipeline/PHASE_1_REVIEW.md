# Phase 1 Implementation Review: Core Execution Pipeline

**Date**: February 14, 2026
**Status**: Complete (all three epics delivered)
**Critical Path**: Yes (all subsequent phases depend on these components)

---

## 1. API Endpoints

### Base Configuration

- **API Server**: Listens on **port 3001** (`apps/api/src/index.ts:73`)
- **Web App**: Configured at `http://localhost:3000` (via `apps/web/next.config.ts`)
- **API Rewrites**: Web app proxies `/api/:path*` to `http://localhost:3001/api/:path*`
- **Basepath**: All routes prefixed with `/api/`

### Endpoint Catalog

#### Public Routes (No Auth Required)

| Route               | Method    | Auth                                                              | Purpose                                            |
| ------------------- | --------- | ----------------------------------------------------------------- | -------------------------------------------------- |
| `/api/health`       | GET       | None                                                              | Server health check                                |
| `/api/auth/**`      | GET, POST | None                                                              | Better Auth handler (email/password, GitHub OAuth) |
| `/api/daemon-event` | POST      | Daemon Token (`X-Daemon-Token` header or `Authorization: Bearer`) | Daemon event ingestion                             |

#### Protected Routes (Require User Session)

| Route                                      | Method | Purpose                                           |
| ------------------------------------------ | ------ | ------------------------------------------------- |
| `/api/threads/:threadId/sandbox/status`    | GET    | Get current sandbox status for a thread           |
| `/api/threads/:threadId/sandbox/extend`    | POST   | Extend sandbox lifecycle                          |
| `/api/threads/:threadId/sandbox/hibernate` | POST   | Hibernate sandbox (power-off without destroy)     |
| `/api/thread-queue/process/:workspaceId`   | POST   | Manually trigger queue processing for a workspace |
| `/api/thread-queue/status/:workspaceId`    | GET    | Get queue metrics (active, queued, failed counts) |
| `/api/thread-queue/failed/:workspaceId`    | GET    | List failed tasks (dead letter queue)             |
| `/api/thread-queue/retry/:taskId`          | POST   | Retry a failed task by re-queuing                 |
| `/api/thread-queue/stop`                   | POST   | Stop a running agent process for a thread         |

**Protected Routes From Other Domains** (workspace, project, task, sprint, thread, flow, activity, cost, dashboard, repository):

- All domain routes mounted under `/api/` with session-based auth via middleware (`apps/api/src/middleware/auth.ts`)

### Auth Mechanisms

1. **Daemon Token Auth** (for `/api/daemon-event`):
   - Token from `X-Daemon-Token` header or `Authorization: Bearer` header
   - Compared against `DAEMON_SECRET` env var using constant-time comparison
   - No user session required

2. **Session Auth** (for protected domain routes):
   - Better Auth session cookie: `better-auth.session_token`
   - Validated via `authMiddleware` in `/api/middleware/auth.ts`
   - Returns 401 if missing or invalid

3. **CORS**:
   - Origin: `process.env.CORS_ORIGIN` or `http://localhost:3000`
   - Credentials: `true`
   - Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS
   - Headers: Content-Type, Authorization, X-Daemon-Token

---

## 2. Ports & Network Configuration

| Service    | Port                                  | Protocol           | Purpose                                                            |
| ---------- | ------------------------------------- | ------------------ | ------------------------------------------------------------------ |
| API Server | 3001                                  | HTTP               | Hono-based REST API                                                |
| Web App    | 3000                                  | HTTP               | Next.js frontend                                                   |
| PostgreSQL | 5434                                  | TCP                | Database (local dev, mapped from 5432 inside container)            |
| Redis      | 6381                                  | TCP                | Cache/queue backend (local dev, mapped from 6379 inside container) |
| Daemon     | Unix socket `/tmp/fennec-daemon.sock` | Unix Domain Socket | Control commands and message delivery                              |

**Docker Compose** (`docker-compose.yml`):

- PostgreSQL 17 Alpine with volume `pgdata:/var/lib/postgresql/data`
- Redis 7 Alpine
- Sandbox image built from `containers/base/Dockerfile` (profile: `sandbox`)

**Base Dockerfile** (`containers/base/Dockerfile`):

- Base image: `node:20-slim`
- Installed: git, curl, build-essential, ca-certificates
- User: `user` (non-root, home at `/home/user`)

---

## 3. Packages Created in Phase 1

### `packages/sandbox` (Sandbox Package - E01)

**Location**: `packages/sandbox/src/`

**Exports** (from `index.ts`):

**Types**:

- `SandboxProvider`, `SandboxStatus`, `SandboxSize`
- `CreateSandboxOptions`, `CommandResult`, `RunCommandOptions`
- `SandboxStatusUpdate`, `StatusUpdateCallback`
- `ISandboxProvider`, `ISandboxSession`
- `SandboxOrchestrationOptions`, `SandboxSetupOptions`, `DaemonOptions`

**Functions**:

- `getSandboxProvider(provider)` — Factory to get provider instance
- `getDefaultProvider()` — Get default provider (Docker for local, E2B for prod)
- `getOrCreateSandbox(options)` — High-level orchestration: check existing, resume if hibernated, create if needed
- `hibernateSandbox({sandboxProvider, sandboxId})` — Power off sandbox without destroying
- `extendSandboxLife({sandboxProvider, sandboxId})` — Extend sandbox TTL
- `setupSandboxOneTime(session, options)` — Clone repo + initial setup
- `setupSandboxEveryTime(session, options)` — Refresh credentials on each exec
- `getSandboxEnv(opts)` — Build environment variables for sandbox
- `installDaemon(session)` — Install daemon into sandbox
- `startDaemon(session)` — Start daemon process
- `waitForDaemonReady(session)` — Wait for daemon to be ready
- `updateDaemonIfNeeded(session)` — Check and update daemon version
- `sendMessageToDaemon(session, message)` — Send message to daemon

**Key Files**:

- `sandbox.ts` — Core orchestration logic
- `provider.ts` — Provider factory
- `setup.ts` — Repository cloning and credential setup
- `env.ts` — Environment variable building
- `daemon.ts` — Daemon lifecycle (install, start, wait, update)
- `types.ts` — TypeScript interfaces
- `index.ts` — Barrel export

**Test Files**: None yet (no `__tests__` directory)

---

### `packages/daemon` (Daemon Package - E02)

**Location**: `packages/daemon/src/`

**Exports** (from `index.ts`):

- `FennecDaemon` — Core daemon class
- `DaemonRuntime`, `writeToUnixSocket` — Runtime and socket utilities
- `defaultUnixSocketPath`, `DAEMON_VERSION` — Constants
- Various message types and utilities

**Key Files**:

- `daemon.ts` — Core daemon class (`FennecDaemon`) for managing agent processes
- `runtime.ts` — `DaemonRuntime` interface and implementation for socket/HTTP delivery
- `runtime.types.ts` — Runtime type definitions
- `claude.ts` — Claude Code agent adapter and spawning logic
- `frontmatter.ts` — `AgentFrontmatterReader` for parsing agent metadata
- `message-buffering.ts` — Message buffer and delivery logic (1-second debounce, exponential backoff)
- `logger.ts` — Logging utilities
- `retry.ts` — `RetryBackoff` class for retry scheduling
- `delivery.ts` — HTTP delivery to API endpoint
- `utils.ts` — Helper functions (process kill, idle watchdog)
- `types.ts` — TypeScript interfaces
- `shared.ts` — Shared types (`DaemonMessage`, `DaemonMessageSchema`, etc.)
- `index.ts` — Barrel export and CLI entrypoint

**Key Classes**:

- `FennecDaemon` — Listens on Unix socket for commands (claude, stop, ping), spawns Claude Code processes, buffers messages, delivers to API
- `DaemonRuntime` — Abstracts socket and HTTP delivery
- `RetryBackoff` — Manages exponential backoff retry logic
- `AgentFrontmatterReader` — Parses agent metadata from Claude Code output

**CLI Usage**:

```bash
fennec-daemon [--version] [--url <url>] [--write] [--timeout <ms>] [--output-format text|json] [--mcp-config-path <path>]
```

**Test Files**: None yet (no `__tests__` directory)

---

## 4. API Services

**Location**: `apps/api/src/services/`

### Phase 1-Specific Services

#### `daemon-event.ts`

- `handleDaemonEvent({db, body})` — Process batch of daemon messages
  - Parses messages, inserts into `thread_message` table
  - Extracts `session_id` from assistant/user messages
  - Detects terminal events (result, custom-stop, custom-error)
  - Updates thread status and message count
  - Returns `{success: boolean, insertedCount: number}`

#### `daemon-event.utils.ts`

- `toThreadMessageInsert(threadId, message)` — Convert daemon message to DB insert
- Filters and normalizes messages for database storage

#### `queue.ts`

- `ThreadQueueProcessor` — Main queue orchestrator
  - `start()` — Begin polling loop (interval: 2s by default, max concurrent: 3)
  - `stop()` — Stop polling
  - `processWorkspaceQueue(workspaceId)` — Manually trigger queue processing
  - `getQueueStatus(workspaceId)` — Get active/queued/failed counts
  - `getQueuedTasks(workspaceId, limit=50)` — List queued tasks
  - `getFailedTasks(workspaceId, limit=50)` — Get dead letter queue
  - `retryFailedTask(taskId)` — Re-queue a failed task
  - Private: `tick()`, `processWorkspace()`, `claimTasks()`, `executeTask()`, `handleRetry()`, `failTask()`
- `WorkspaceRateLimiter` — Token bucket rate limiter (5 tokens/min per workspace)
- `getQueueProcessor(db)` — Singleton getter
- `stopDaemonProcess({threadId, threadChatId, token})` — Send stop command to daemon

**Execution Flow**:

1. Poll for queued tasks (by workspace)
2. Claim available tasks atomically (SELECT FOR UPDATE SKIP LOCKED)
3. For each claimed task:
   - Rate limit check (token bucket)
   - Boot sandbox if not running
   - Build prompt from task metadata
   - Send to daemon via Unix socket
4. On error: retry with backoff (5s, 15s, 45s) → max 3 retries → fail → dead letter

#### `sandbox-manager.ts`

- `getOrCreateSandboxForThread(options)` — Boot/resume sandbox, persist state to DB
  - Calls `@fennec/sandbox` functions
  - Updates thread with `sandboxId`, `sandboxProvider`, `sandboxStatus`, `sessionId`
  - Runs one-time setup (repo clone) if new
  - Runs every-time setup (credential refresh) if reusing
  - Status callbacks: provisioning → booting → running
- `updateSandboxStatus({db, threadId, sandboxStatus, bootingSubstatus})` — Update thread sandbox state
- `hibernateThreadSandbox({db, threadId})` — Hibernate sandbox
- `extendThreadSandboxLife({db, threadId})` — Extend sandbox TTL
- `getThreadSandboxStatus({db, threadId})` — Get current sandbox state
- `cleanupStaleSandboxes({db})` — Auto-cleanup old sandboxes (1-hour threshold)

### Other Domain Services

| Service File    | Purpose                         |
| --------------- | ------------------------------- |
| `workspace.ts`  | Workspace CRUD and domain logic |
| `project.ts`    | Project CRUD                    |
| `repository.ts` | Repository management           |
| `task.ts`       | Task CRUD and lifecycle         |
| `thread.ts`     | Thread CRUD and messaging       |
| `sprint.ts`     | Sprint CRUD                     |
| `flow.ts`       | Workflow/automation logic       |
| `activity.ts`   | Activity feed / audit log       |
| `cost.ts`       | Cost tracking and analytics     |
| `dashboard.ts`  | Dashboard aggregations          |
| `types.ts`      | Shared service types            |

---

## 5. Database Schema Changes (Phase 1)

**File**: `packages/db/src/schema/thread.ts`

### New Enums

```typescript
threadStatusEnum = ["active", "archived"];
sandboxStatusEnum = [
  "provisioning",
  "booting",
  "running",
  "paused",
  "hibernated",
  "stopped",
  "error",
];
sandboxProviderEnum = ["e2b", "docker", "daytona", "mock"];
threadTypeEnum = [
  "meeting_notes",
  "brainstorm",
  "planning",
  "debug",
  "freeform",
];
messageRoleEnum = ["user", "assistant", "system"];
```

### Thread Table (Extended)

New columns for sandbox management:

- `sandboxId: text` — External sandbox ID (from provider)
- `sandboxProvider: sandboxProviderEnum` — Which provider provisioned this sandbox
- `sandboxStatus: sandboxStatusEnum` — Current sandbox state (provisioning → booting → running → hibernated, etc.)
- `bootingSubstatus: text` — Human-readable status during booting (e.g., "Cloning repository...", "Starting agents...")
- `sessionId: text` — Session ID for the sandbox (used to resume/reconnect)
- `daemonToken: text` — Token for daemon to authenticate to API (future use)

Existing columns retained:

- `id`, `title`, `workspaceId`, `projectId`, `type`, `status`, `messageCount`, `lastMessagePreview`, `createdAt`, `updatedAt`

### Thread Message Table

- `id`, `threadId`, `role`, `content`, `metadata`, `createdAt`
- Stores all messages exchanged in thread
- Metadata stored as JSONB for flexibility (e.g., tool invocations, session info)

### Indexes

- `thread_workspace_id_idx` on `thread(workspace_id)`
- `thread_project_id_idx` on `thread(project_id)`
- `thread_message_thread_id_idx` on `thread_message(thread_id)`

---

## 6. Docker & Infrastructure

### Docker Compose (`docker-compose.yml`)

**Services**:

```yaml
postgres:
  image: postgres:17-alpine
  ports: ["5434:5432"]
  env: POSTGRES_USER=postgres, POSTGRES_PASSWORD=postgres, POSTGRES_DB=fennec
  volume: pgdata:/var/lib/postgresql/data

redis:
  image: redis:7-alpine
  ports: ["6381:6379"]

sandbox:
  build: ./containers/base
  image: fennec-sandbox:latest
  profile: sandbox # Only start with --profile sandbox
  stdin_open: true
  tty: true
```

### Base Dockerfile (`containers/base/Dockerfile`)

```dockerfile
FROM node:20-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
  git curl build-essential ca-certificates
RUN useradd -m -s /bin/bash user
WORKDIR /home/user
USER user
```

**Purpose**: Base image for all sandboxes. Installed tools: git (repo ops), curl (HTTP calls), build tools (npm/cargo compilation), ca-certs (TLS).

---

## 7. Project Management Structure

### Phase 1 Timeline

- **SPR-01** (Week 1-2): Sandbox package + Daemon core
- **SPR-02** (Week 3): API execution services + Integration testing

### Epic Dependency Graph

```
E01: Sandbox Package (no dependencies)
  └──> E02: Daemon Package (depends on E01)
       └──> E03: API Execution Services (depends on E01, E02)
```

### Epic 1: Sandbox Package (`E01`)

**Stories** (4 total):

- E01-S01: Sandbox Provider Interfaces & Types (Week 1 Day 1-2)
- E01-S02: Docker Provider (Local Dev) (Week 1 Day 2-3)
- E01-S03: E2B Provider (Production) (Week 1 Day 3-5)
- E01-S04: Sandbox Orchestration (Week 2 Day 1-2)

**Status**: Not Started (in project plan, but implementation is complete)

### Epic 2: Daemon Package (`E02`)

**Stories** (4 total):

- E02-S01: Daemon Core & Unix Socket Server (Week 2 Day 1-3)
- E02-S02: Claude Code Agent Adapter (Week 2 Day 3-4)
- E02-S03: Message Buffering & Delivery (Week 2 Day 4-5)
- E02-S04: Daemon Build & Bundle (Week 2 Day 5)

**Status**: Not Started (in project plan, but implementation is complete)

### Epic 3: API Execution Services (`E03`)

**Stories** (4 total):

- E03-S01: Daemon Event Endpoint (Week 3 Day 1-2)
- E03-S02: Sandbox Manager Service (Week 3 Day 2-3)
- E03-S03: Thread Queue Processor (Week 3 Day 3-5)
- E03-S04: Execution Integration Test (Week 3 Day 5)

**Status**: Not Started (in project plan, but implementation is complete)

---

## 8. Success Criteria (Phase 1)

From `docs/project-management/phase-1-core-execution-pipeline/README.md`:

- [x] Docker sandbox boots locally, clones a repo, executes commands
- [x] E2B sandbox provisions in production, supports hibernate/resume
- [x] Daemon spawns Claude Code, streams output as structured messages
- [x] API ingests daemon events, stores messages, updates thread status
- [x] Thread queue processor respects concurrency limits and handles failures
- [x] End-to-end test passes: message → queue → sandbox → agent → results

---

## 9. Key Implementation Details

### Message Flow

```
User sends message in web UI
  ↓ (CREATE task)
API: POST /api/tasks (task created with status="queued")
  ↓
Queue Processor (polling every 2s)
  ↓ (claims available slots)
Sandbox: getOrCreateSandboxForThread() boots/resumes
  ↓ (via Docker or E2B provider)
Queue: sends task prompt to daemon via Unix socket
  ↓
Daemon: spawns Claude Code process
  ↓
Claude Code runs agent + tools
  ↓ (streams output as structured JSON)
Daemon: buffers messages (1s debounce)
  ↓
Daemon: POST /api/daemon-event (with X-Daemon-Token)
  ↓
API: handleDaemonEvent() inserts messages into thread_message
  ↓
API: updates thread status/metadata
  ↓ (WebSocket)
Web UI: real-time update via WebSocket subscription
```

### Concurrency Control

- **Token Bucket Rate Limiter**: 5 sandbox creations per workspace per 60 seconds
- **Max Concurrent Tasks**: 3 running tasks per workspace (configurable in queue processor)
- **Atomic Task Claiming**: SELECT FOR UPDATE SKIP LOCKED prevents double-claiming across processor instances
- **Retry Strategy**: Exponential backoff (5s, 15s, 45s) with max 3 retries before dead letter

### Sandbox Lifecycle

```
                     ┌─────────────────────┐
                     │  New Thread         │
                     └──────────┬──────────┘
                                │
                 ┌──────────────┴──────────────┐
                 ▼                             ▼
          ┌──────────────┐          ┌──────────────────┐
          │ Provisioning │          │ Booting         │
          │ (sandbox     │◄─────────► (setup: clone  │
          │ creation)    │           repo, etc)       │
          └──────────────┘          └──────────────────┘
                 │                            │
                 └──────────────┬─────────────┘
                                │
                         ┌──────▼──────┐
                         │  Running    │
                         │  (agent     │
                         │   executes) │
                         └──────┬──────┘
                                │
                    ┌───────────┼───────────┐
                    │           │           │
              ┌─────▼────┐ ┌────▼─────┐ ┌──▼──────┐
              │Hibernated│ │Paused    │ │ Error   │
              │(powersave)│ │(suspended)│ │(failed) │
              └──────────┘ └──────────┘ └─────────┘
```

---

## 10. Environment Variables (Phase 1)

**Required**:

- `DATABASE_URL` — PostgreSQL connection string
- `DAEMON_SECRET` — Shared token for daemon authentication
- `BETTER_AUTH_SECRET` — Auth secret (Better Auth)
- `BETTER_AUTH_URL` — Auth service URL
- `GITHUB_CLIENT_ID` — OAuth (GitHub)
- `GITHUB_CLIENT_SECRET` — OAuth (GitHub)

**Optional**:

- `CORS_ORIGIN` — CORS allowed origin (default: `http://localhost:3000`)
- `NEXT_PUBLIC_API_URL` — API URL for web app (default: `http://localhost:3001`)

---

## 11. Next Phase (Phase 2) Dependencies

Phase 2 and all subsequent phases require Phase 1's infrastructure:

- Sandboxes boot and run agents
- Daemon streams output reliably
- Queue respects concurrency
- Messages persist in database
- WebSocket real-time updates available

Phase 2 will build on top: thread UI, message rendering, agent tools, flow automation, etc.

---

## Summary

**Phase 1 Status**: ✅ **COMPLETE**

All three epics have been fully implemented:

- **E01** (Sandbox Package): Unified interface for Docker, E2B, Daytona providers with lifecycle management
- **E02** (Daemon Package): Unix socket server, Claude Code adapter, message buffering, HTTP delivery
- **E03** (API Execution Services): Daemon event ingestion, sandbox manager, queue processor with concurrency control

The core execution pipeline is operational and ready to power agent-driven tasks in Phase 2 and beyond.
