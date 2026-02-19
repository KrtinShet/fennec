# 01 — Architecture Overview

> Fennec v2 — AI-native development operating system.
> Last updated: 2026-02-20

---

## System Topology

```
┌──────────────────────────────────────────────────────────────────────┐
│                         USER / BROWSER                               │
│  Next.js 16 Web App (apps/web)                                       │
│  Port 3000                                                           │
│                                                                      │
│  ┌──────────────────────┐  ┌──────────────────────────────────────┐  │
│  │ Chat Panel            │  │ Terminal Panel (xterm.js)            │  │
│  │ - Agent output stream │  │ - Full PTY access to sandbox shell  │  │
│  │ - Tool call rendering │  │ - Runs independently of agent       │  │
│  │ - Follow-up messages  │  │ - Extends sandbox lifetime on use   │  │
│  └──────────┬───────────┘  └───────────────────┬──────────────────┘  │
│             │                                   │                    │
│        WS: thread:<id>                    WS: sandbox:<id>:<provider>│
└─────────────┬───────────────────────────────────┬────────────────────┘
              │                                   │
              ▼                                   ▼
┌─────────────────────────────────────────────────────────────────────┐
│               HONO API SERVER + REALTIME (apps/api)                  │
│                                                                      │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────────────────────┐ │
│  │ Better Auth  │  │ REST Routes  │  │ Webhook Routes              │ │
│  │ (email/pass, │  │ (all CRUD)   │  │ POST /api/daemon-event      │ │
│  │  GitHub      │  │              │  │ POST /api/webhooks/github   │ │
│  │  OAuth)      │  │              │  │                             │ │
│  └─────────────┘  └──────────────┘  └─────────────────────────────┘ │
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐    │
│  │ Services                                                      │    │
│  │ thread-status   turn-processor   queue   sandbox-manager      │    │
│  │ daemon-event    context-compiler  cost   budget                │    │
│  └──────────────────────────────────────────────────────────────┘    │
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐    │
│  │ Realtime Server (@fennec/realtime, Hono WS adapter)           │    │
│  │ Channels: thread:<id>, sandbox:<id>:<provider>, user:<id>     │    │
│  │ - Broadcasts daemon events to browser                         │    │
│  │ - Proxies PTY I/O to sandbox                                  │    │
│  │ - Heartbeat (30s), reconnection, idle cleanup                 │    │
│  └──────────────────────────────────────────────────────────────┘    │
│                                                                      │
│  ┌───────────────────────────────────────────────────────────────┐   │
│  │                    PostgreSQL (Drizzle ORM)                    │   │
│  └───────────────────────────────────────────────────────────────┘   │
└──────────┬───────────────────────────────────────────────────────────┘
           │ Creates & manages sandboxes
           │
┌──────────▼───────────────────────────────────────────────────────────┐
│                  SANDBOX (E2B / Docker / Daytona)                     │
│                                                                      │
│  ┌────────────────────────────────────────────────────────────────┐  │
│  │  Fennec Daemon (@fennec/daemon)                                │  │
│  │  - Listens on Unix socket /tmp/fennec-daemon.sock              │  │
│  │  - Spawns AI agent CLIs (Claude Code, Gemini, Codex, etc.)     │  │
│  │  - Supports --resume <sessionId> for conversation continuity   │  │
│  │  - Buffers agent output → POSTs to /api/daemon-event           │  │
│  │  - Captures session_id from agent output for resume            │  │
│  │  - Retry with exponential backoff                              │  │
│  │  - 15-min idle watchdog per process                            │  │
│  └────────────────────────────────────────────────────────────────┘  │
│                                                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌─────────────────────────┐    │
│  │ Claude Code  │  │ Gemini CLI   │  │ Codex / Amp / Opencode  │    │
│  │ (primary)    │  │              │  │                         │    │
│  └──────────────┘  └──────────────┘  └─────────────────────────┘    │
│                                                                      │
│  ┌──────────────┐  ┌──────────────────────────────────────────┐      │
│  │ MCP Server   │  │ Git repo clone + branch management       │      │
│  │ (fennec-mcp) │  │ PTY access via sandbox provider SDK      │      │
│  └──────────────┘  └──────────────────────────────────────────┘      │
└──────────────────────────────────────────────────────────────────────┘

CLI (apps/cli):
  fennec thread/task/sprint  ──REST──→  API Server
  fennec session pull/push   ──REST──→  API Server
    └── Pulls branch + transcript to local
    └── User runs: claude --resume <sessionId>
    └── Push syncs git + transcript back to cloud
```

---

## Apps

| App              | Tech                                            | Purpose                                                     | Status       |
| ---------------- | ----------------------------------------------- | ----------------------------------------------------------- | ------------ |
| `apps/web`       | Next.js 16, React 19, Tailwind v4, Radix/shadcn | Main web app — threads, tasks, sprints, flows, dashboard    | **Built**    |
| `apps/api`       | Hono, Node.js                                   | REST API server, auth, WebSocket, domain CRUD services      | **Built**    |
| `apps/execution` | Hono, Node.js                                   | Execution engine — turn/queue processing, sandbox lifecycle | **Built**    |
| `apps/gateway`   | Hono, Node.js                                   | Daemon gateway — spawns/manages agent CLI processes         | **Built**    |
| `apps/worker`    | Hono, Node.js                                   | Background jobs — context compilation, cost calculation     | **Built**    |
| `apps/cli`       | Commander + Ink                                 | Terminal client for thread/task management                  | **Scaffold** |

## Packages

| Package                    | Purpose                                                             | Status    |
| -------------------------- | ------------------------------------------------------------------- | --------- |
| `@fennec/db`               | Drizzle ORM schema (27+ tables), migrations, queries                | **Built** |
| `@fennec/types`            | Shared TypeScript types (includes agent protocol types)             | **Built** |
| `@fennec/auth`             | Better Auth config + client, JWT token schema (E44-S01)             | **Built** |
| `@fennec/realtime`         | WebSocket server, pg LISTEN/NOTIFY event bus, CompositeEventBus     | **Built** |
| `@fennec/sandbox`          | Sandbox lifecycle: create, setup, git clone, hibernate              | **Built** |
| `@fennec/daemon`           | Agent process manager, agent protocol normalizers, message delivery | **Built** |
| `@fennec/mcp-server`       | MCP tools for agents (tasks, context, knowledge, messaging)         | **Built** |
| `@fennec/utils`            | Encryption, retry, error handling                                   | **Built** |
| `@fennec/cli-api-contract` | CLI-to-API contract types                                           | **Built** |
| `@fennec/templates`        | Thread/task/prompt templates                                        | **Built** |

**Tests**: 275+ Vitest unit tests, Playwright E2E suite.

---

## Tech Stack Summary

| Layer            | Technology                                               |
| ---------------- | -------------------------------------------------------- |
| Frontend         | Next.js 16, React 19, Tailwind CSS v4, Radix UI / shadcn |
| State Management | TanStack React Query                                     |
| Auth             | Better Auth (email/password + GitHub OAuth)              |
| Backend          | Hono.js (all five services)                              |
| Database         | PostgreSQL + Drizzle ORM                                 |
| Realtime         | WebSocket (Hono WS adapter) + pg LISTEN/NOTIFY           |
| Agent Execution  | Sandboxed (E2B / Docker / Daytona)                       |
| CLI              | Commander + Ink                                          |
| Testing          | Vitest (unit) + Playwright (E2E)                         |
| Language         | TypeScript throughout                                    |
| Monorepo         | pnpm workspaces + Turborepo                              |

---

## Key Design Decisions

### 1. Separate API Server (Hono) instead of Next.js API Routes

Fennec runs a standalone Hono server on port 8889 rather than using Next.js API routes. This enables:

- Independent scaling of API and frontend
- Cleaner separation of concerns
- Easier CLI and daemon integration (no Next.js dependency)
- WebSocket server co-located with REST routes

### 2. Workspace > Project > Repository Hierarchy

Multi-tenant workspace layer for client/product isolation:

- **Workspace**: Org isolation boundary. Users can belong to multiple workspaces. Budget controls (daily/weekly/monthly USD limits).
- **Project**: A product or initiative within a workspace. Contains threads, tasks, sprints, skills, knowledge.
- **Repository**: GitHub repo linked to a project (many-to-one). Each thread targets a specific repository.

### 3. Sandbox-Based Agent Execution

Agents run inside isolated cloud sandboxes, not on the server:

- Security isolation — untrusted code runs in disposable VMs
- Persistent git state — each thread has its own sandbox with cloned repo
- Multi-agent support — Claude, Gemini, Codex, Amp, Opencode adapters
- Provider abstraction — Docker (local dev), E2B (production), Daytona, Mock (test)

### 4. Daemon as IPC Bridge

The daemon inside each sandbox (`@fennec/daemon`) acts as a bridge between the API and agent CLIs:

- API sends commands via Unix socket (`/tmp/fennec-daemon.sock`) --> Daemon spawns CLI --> CLI output is buffered (1s debounce) and batched by `threadChatId` --> POSTed to `/api/daemon-event`
- Decouples agent execution from web server
- Reliable message delivery with exponential backoff retry
- 15-min idle watchdog per process
- Agent registry with adapters for each CLI (command construction, output parsing)

### 5. Thread as Universal Entry Point

Threads are where conversations become structured work:

- Thread creation --> sandbox boot --> daemon start --> agent spawn --> message streaming --> completion
- Multiple messages within a thread share the same sandbox and git branch
- Thread status machine:

```
active → working → awaiting_input → working → ... → complete
                        │                ▲
                        │                │
                   agent finishes    user sends
                   its turn          follow-up
                        │
                        └──→ locked (local CLI session)
```

Status values: `active`, `working`, `awaiting_input`, `complete`, `archived`, `locked`

### 6. Session Continuity via `--resume`

Agents maintain conversation context across turns within a thread:

- Daemon captures `session_id` from agent stream-json output
- Stored on thread record in DB (`thread.sessionId`)
- Subsequent messages spawn agent with `claude --resume <sessionId>`
- Full context preserved — agent remembers previous turns, file edits, decisions

### 7. Session Locking for Cloud/Local Isolation

A thread can be worked on from the cloud (web app) or locally (CLI pull), but never both simultaneously:

- `local` lock: acquired by `fennec session pull`, released by `fennec session push`
- `cloud` lock: acquired by queue processor when dispatching to daemon, released on turn complete
- Stale lock timeout: 24 hours with no activity --> auto-expires
- Prevents conflicts between local git changes and sandbox git state

### 8. Two Execution Paths

Fennec supports two modes of agent execution:

- **Turn-based (conversational)**: User sends a message in a thread --> `TurnProcessor` claims the turn --> sandbox boots --> agent executes --> output streams back --> agent finishes --> user can send follow-up. Polls every 2s, max 2 concurrent turns per workspace.
- **Task-based (queue)**: Tasks created from thread proposals or manually --> `ThreadQueueProcessor` claims tasks respecting priority and dependencies --> provisions sandbox --> builds prompt from task title/description/AC --> agent executes --> on completion, cascades to dependent tasks. Polls every 2s, max 3 concurrent tasks per workspace, rate-limited via token bucket (5 tokens/60s).

Both paths use the same sandbox, daemon, and daemon-event infrastructure.

---

## API Route Mounting Order

Route mounting order in `apps/api/src/index.ts` matters for auth:

1. **Public** (no auth): `/health`, `/ready`, Better Auth `/auth/*`, WebSocket `/ws/*`, metrics
2. **Custom auth** (before `authMiddleware`): `daemon-event` (X-Daemon-Token), `github-webhook`, `billing-webhook`
3. **Session-protected** (after `authMiddleware`): All domain routes (35+ route files)

---

## Current Implementation (v2): Deployment Topology

```
Host / VPS
  ├─── apps/api (Hono, port 8889)
  │      ├── REST API routes (35+ route files)
  │      ├── WebSocket server (@fennec/realtime via Hono WS adapter)
  │      │     ├── thread:<id> channels (agent chat streaming)
  │      │     ├── sandbox:<id>:<provider> channels (PTY terminal proxy)
  │      │     └── user:<id> channels (notifications)
  │      ├── Domain services: workspace, project, thread CRUD, billing, settings
  │      └── Event bus bridge (pg LISTEN → local dispatch → WebSocket push)
  │
  ├─── apps/execution (Hono, port 8891)
  │      ├── TurnProcessor — claims pending turns, dispatches to gateway
  │      ├── ThreadQueueProcessor — claims queued tasks, dispatches to gateway
  │      ├── SandboxManager — provisions/resumes/hibernates sandboxes
  │      └── Daemon event handler — receives agent output, updates DB
  │
  ├─── apps/gateway (Hono, port 8890)
  │      ├── POST /execute — spawns agent CLI processes
  │      ├── POST /stop — kills running agent processes
  │      ├── ProcessManager — tracks active agent sessions, idle watchdog
  │      └── Streams results back via WebSocket or HTTP fallback
  │
  ├─── apps/worker (Hono, port 8892)
  │      ├── JobRunner — pg LISTEN for background job dispatch
  │      ├── worker:compile_context — assembles system prompts
  │      └── worker:calculate_cost — cost attribution and recording
  │
  ├─── apps/web (Next.js, port 3000)
  │      ├── Chat panel (subscribes to thread:<id> WebSocket channel)
  │      └── Terminal panel (xterm.js, subscribes to sandbox:<id> channel)
  │
  ├─── PostgreSQL (local docker-compose or Neon/Supabase)
  │      └── pg LISTEN/NOTIFY for cross-process event bus
  └─── Redis (optional, for rate limiting and caching)

E2B / Docker ──── Sandboxes (per-thread, persistent across turns)
  ├─── Agent CLI processes (Claude Code, Gemini, Codex, Amp, Opencode)
  ├─── MCP Server (fennec-mcp — tasks, context, knowledge tools)
  ├─── PTY access via sandbox provider SDK (for web terminal)
  └─── Git repo clone + branch (syncs with local CLI sessions)

CLI (local machine)
  ├─── fennec auth login (OAuth / API key)
  ├─── fennec session pull/push (git + transcript sync with locking)
  └─── claude --resume <sessionId> (native agent CLI interaction)
```

For local development: `docker compose up -d` gives PostgreSQL + Redis. All five apps run via `pnpm dev` (Turborepo). Sandboxes use Docker provider locally, E2B in production.

---

## Phase 12 Evolution (v3)

> Status: **In Progress** (Phase 12, SPR-20 through SPR-24)
> The 3-process split, event bus, agent protocol, and gateway are implemented. Context pipeline and full JWT migration are planned.

### 3-Process Split

The v2 monolith (single Hono API server handling everything) is replaced by three independently deployable processes:

```
┌─────────────────────┐   ┌─────────────────────────┐   ┌──────────────────────┐
│   API Server        │   │   Execution Engine       │   │   Worker Process     │
│   (apps/api)        │   │   (apps/execution)       │   │   (apps/worker)      │
│                     │   │                           │   │                      │
│  - REST routes      │   │  - Turn processor         │   │  - Queue processor   │
│  - Auth middleware  │   │  - ExecutionContext        │   │  - Cost attribution  │
│  - WebSocket server │   │    lifecycle mgmt          │   │  - Notifications     │
│  - Domain services  │   │  - Sandbox orchestration  │   │  - Background jobs   │
│    (billing, notif, │   │  - Daemon gateway calls   │   │  - Analytics         │
│     projects,       │   │  - Event streaming        │   │  - Cleanup tasks     │
│     sprints)        │   │                           │   │                      │
└─────────────────────┘   └─────────────────────────┘   └──────────────────────┘
         │                           │                              │
         └─────────────── PostgreSQL + Redis ─────────────────────┘
                     (shared via pg LISTEN/NOTIFY + event store)
```

### Conversation vs ExecutionContext Separation

The v2 `thread` table conflates conversation state and execution state. v3 cleanly separates these:

**`conversation`** — immutable conversation record

- Owns messages, participants, the chat history
- No knowledge of sandboxes, agents, or execution
- Maps to user-visible "thread" concept

**`execution_context`** — mutable execution record per conversation turn

- Owns sandbox state, agent session, daemon token, lock state
- Created when execution begins, updated as it progresses
- Multiple execution contexts can exist per conversation (one per turn)

**`conversation_execution`** — junction table linking many conversations to many execution contexts

- Enables a single sandbox to serve multiple conversations (future optimization)
- Tracks which conversation triggered which execution

This separation means:

- Fetching the conversation history never joins execution tables
- Execution state changes do not trigger unnecessary conversation re-renders
- Execution contexts can be archived/cleaned up independently of conversation history

### Event-Driven Architecture

v3 replaces polling loops with PostgreSQL `LISTEN/NOTIFY` as the internal event bus:

```
User sends message
    │
    ▼
API Server writes conversation_message + fires turn_created notify
    │
    ▼
Execution Engine listens on turn_created channel → picks up work
    │
    ▼
Execution Engine provisions sandbox, calls daemon gateway
    │
    ▼
Daemon gateway manages agent process, streams execution events back
    │
    ▼
API Server receives execution_complete event via pg notify
    │
    ▼
WebSocket server pushes cache invalidation to frontend
    │
    ▼
Frontend refetches from normalized TanStack Query cache
```

**Notification channels:**

| Channel              | Publisher        | Subscriber         | Payload                          |
| -------------------- | ---------------- | ------------------ | -------------------------------- |
| `turn_created`       | API Server       | Execution Engine   | `{ conversationId, turnId }`     |
| `task_queued`        | API Server       | Worker Process     | `{ taskId, workspaceId }`        |
| `execution_complete` | Execution Engine | API Server, Worker | `{ executionContextId, result }` |
| `sandbox_event`      | Daemon Gateway   | Execution Engine   | `{ sandboxId, type, payload }`   |
| `cost_recorded`      | Worker Process   | API Server         | `{ workspaceId, amount }`        |

### Daemon as Stateless Gateway

The v3 daemon is extracted from inside the sandbox and runs as an external service:

**v2 (current):** Daemon installed inside each sandbox VM, maintains stateful in-memory process table, buffers messages, delivers via HTTP poll

**v3 (target):** Daemon gateway runs outside sandboxes as a persistent service:

- Receives execution requests via REST or gRPC from Execution Engine
- Manages agent processes externally via SSH/API into sandboxes
- Streams output events back to Execution Engine via WebSocket or SSE
- No persistent state — all execution state lives in the event store (PostgreSQL)
- Scales horizontally (multiple gateway instances, consistent hashing by sandboxId)

### v3 Deployment Topology

```
┌──────────────────────────────────────────────────────────────┐
│                    Load Balancer / Ingress                    │
└──────────┬───────────────────────────────────┬───────────────┘
           │                                   │
           ▼                                   ▼
┌──────────────────┐                 ┌──────────────────┐
│   API Server     │                 │  Execution Engine│
│   (stateless)    │                 │  (stateless)     │
│   N replicas     │                 │  M replicas      │
└──────┬───────────┘                 └────────┬─────────┘
       │                                      │
       │         ┌──────────────────┐         │
       └────────►│  PostgreSQL      │◄────────┘
                 │  (primary)       │
                 │  - event store   │
                 │  - LISTEN/NOTIFY │
                 └────────┬─────────┘
                          │
                 ┌────────▼─────────┐
                 │  Redis           │
                 │  - rate limits   │
                 │  - token buckets │
                 │  - session cache │
                 └──────────────────┘

┌──────────────────────────────────────────────────────────────┐
│                  Daemon Gateway Cluster                       │
│  (external to sandboxes, manages agent process lifecycle)    │
│  Daemon-GW-1   Daemon-GW-2   Daemon-GW-3                     │
└──────────────────────────────────────────────────────────────┘
           │           │           │
           ▼           ▼           ▼
    Sandbox-A     Sandbox-B    Sandbox-C
    (pure exec)   (pure exec)  (pure exec)

Worker Process (1 instance, queue consumer)
  └── Processes background jobs: cost attribution, notifications, cleanup
```
