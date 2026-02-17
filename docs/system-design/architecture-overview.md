# Architecture Overview

> Fennec v2 — AI-native development operating system.
> Last updated: 2026-02-17

---

## System Architecture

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

| App        | Tech                                            | Purpose                                                  | Status       |
| ---------- | ----------------------------------------------- | -------------------------------------------------------- | ------------ |
| `apps/web` | Next.js 16, React 19, Tailwind v4, Radix/shadcn | Main web app — threads, tasks, sprints, flows, dashboard | **Built**    |
| `apps/api` | Hono, Node.js                                   | REST API server, auth, WebSocket, services               | **Built**    |
| `apps/cli` | Commander + Ink                                 | Terminal client for thread/task management               | **Scaffold** |

## Packages

| Package              | Purpose                                                                | Status    |
| -------------------- | ---------------------------------------------------------------------- | --------- |
| `@fennec/db`         | Drizzle ORM schema (27+ tables), migrations, queries                   | **Built** |
| `@fennec/types`      | Shared TypeScript types                                                | **Built** |
| `@fennec/auth`       | Better Auth config + client                                            | **Built** |
| `@fennec/realtime`   | WebSocket server — channel manager, heartbeat, idle cleanup            | **Built** |
| `@fennec/sandbox`    | Sandbox lifecycle: create, setup, git clone, daemon install, hibernate | **Built** |
| `@fennec/daemon`     | Agent process manager, Unix socket IPC, message delivery               | **Built** |
| `@fennec/mcp-server` | MCP tools for agents (tasks, context, knowledge, messaging)            | **Built** |
| `@fennec/utils`      | Encryption, retry, error handling                                      | **Built** |

**Tests**: 275+ Vitest unit tests, Playwright E2E suite.

---

## Key Design Decisions

### 1. Separate API Server (Hono) instead of Next.js API Routes

Fennec runs a standalone Hono server on port 3001 rather than using Next.js API routes. This enables:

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

- API sends commands via Unix socket (`/tmp/fennec-daemon.sock`) → Daemon spawns CLI → CLI output is buffered (1s debounce) and batched by `threadChatId` → POSTed to `/api/daemon-event`
- Decouples agent execution from web server
- Reliable message delivery with exponential backoff retry
- 15-min idle watchdog per process
- Agent registry with adapters for each CLI (command construction, output parsing)

### 5. Thread as Universal Entry Point

Threads are where conversations become structured work:

- Thread creation → sandbox boot → daemon start → agent spawn → message streaming → completion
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
- Stale lock timeout: 24 hours with no activity → auto-expires
- Prevents conflicts between local git changes and sandbox git state

### 8. Two Execution Paths

Fennec supports two modes of agent execution:

- **Turn-based (conversational)**: User sends a message in a thread → `TurnProcessor` claims the turn → sandbox boots → agent executes → output streams back → agent finishes → user can send follow-up. Polls every 2s, max 2 concurrent turns per workspace.
- **Task-based (queue)**: Tasks created from thread proposals or manually → `ThreadQueueProcessor` claims tasks respecting priority and dependencies → provisions sandbox → builds prompt from task title/description/AC → agent executes → on completion, cascades to dependent tasks. Polls every 2s, max 3 concurrent tasks per workspace, rate-limited via token bucket (5 tokens/60s).

Both paths use the same sandbox, daemon, and daemon-event infrastructure.

---

## API Route Mounting Order

Route mounting order in `apps/api/src/index.ts` matters for auth:

1. **Public** (no auth): `/health`, `/ready`, Better Auth `/auth/*`, WebSocket `/ws/*`, metrics
2. **Custom auth** (before `authMiddleware`): `daemon-event` (X-Daemon-Token), `github-webhook`, `billing-webhook`
3. **Session-protected** (after `authMiddleware`): All domain routes (35+ route files)

---

## Deployment Topology

```
Host / VPS
  ├─── apps/api (Hono, port 3001)
  │      ├── REST API routes (35+ route files)
  │      ├── WebSocket server (@fennec/realtime via Hono WS adapter)
  │      │     ├── thread:<id> channels (agent chat streaming)
  │      │     ├── sandbox:<id>:<provider> channels (PTY terminal proxy)
  │      │     └── user:<id> channels (notifications)
  │      ├── Services: turn-processor, queue, sandbox-manager, daemon-event,
  │      │             context-compiler, thread-status, cost, budget
  │      └── Daemon event handler (receives agent output, broadcasts via WS)
  │
  ├─── apps/web (Next.js, port 3000)
  │      ├── Chat panel (subscribes to thread:<id> WebSocket channel)
  │      └── Terminal panel (xterm.js, subscribes to sandbox:<id> channel)
  │
  ├─── PostgreSQL (local docker-compose or Neon/Supabase)
  └─── Redis (optional, for queue processing)

E2B / Docker ──── Sandboxes (per-thread, persistent across turns)
  ├─── Fennec Daemon (Unix socket, spawns agents, buffers output)
  ├─── Agent CLI processes (Claude Code, Gemini, Codex, Amp, Opencode)
  ├─── MCP Server (fennec-mcp — tasks, context, knowledge tools)
  ├─── PTY access via sandbox provider SDK (for web terminal)
  └─── Git repo clone + branch (syncs with local CLI sessions)

CLI (local machine)
  ├─── fennec auth login (OAuth / API key)
  ├─── fennec session pull/push (git + transcript sync with locking)
  └─── claude --resume <sessionId> (native agent CLI interaction)
```

For local development: `docker compose up -d` gives PostgreSQL + Redis. Apps run via `pnpm dev` (Turborepo). Sandboxes use Docker provider locally, E2B in production.
