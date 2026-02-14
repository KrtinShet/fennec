# Architecture Overview

> Fennec v2 — AI-native development operating system.
> Last updated: 2026-02-13

---

## Current Architecture (what's running today)

```
┌──────────────────────────────────────────────────────────────────────┐
│                         USER / BROWSER                               │
│  Next.js 16 Web App (apps/web)  ← TanStack Query →  Hono API        │
│  Port 3000                                           Port 3001       │
└──────────┬───────────────────────────────────────────┬───────────────┘
           │ HTTP REST (fetch)                         │
           │                                           │
┌──────────▼───────────────────────────────────────────▼───────────────┐
│                      HONO API SERVER (apps/api)                      │
│                                                                      │
│  ┌─────────────┐  ┌──────────────────────────────────────────────┐  │
│  │ Better Auth  │  │ REST Routes                                  │  │
│  │ (email/pass  │  │ /api/workspaces, /api/projects,              │  │
│  │  + GitHub    │  │ /api/repositories, /api/threads,             │  │
│  │  OAuth)      │  │ /api/tasks, /api/sprints, /api/flows         │  │
│  └─────────────┘  └──────────────────────────────────────────────┘  │
│                                                                      │
│  ┌───────────────────────────────────────────────────────────────┐   │
│  │              PostgreSQL (Drizzle ORM) — packages/db            │   │
│  │  Tables: user, session, account, verification, workspace,     │   │
│  │  workspaceMember, project, repository, thread, threadMessage,  │   │
│  │  task, taskDependency, sprint, sprintTask, flow, flowTemplate,│   │
│  │  flowRun, flowApproval, activityEvent, costEvent,             │   │
│  │  agentCredential, userSettings, featureFlag, userFeatureFlag   │   │
│  └───────────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────────┘

NOT YET CONNECTED:
  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
  │ apps/daemon     │  │ packages/sandbox│  │ packages/       │
  │ (stub)          │  │ (stub)          │  │ realtime (stub) │
  └─────────────────┘  └─────────────────┘  └─────────────────┘
```

### What exists and works

| Layer    | Component           | Status       | Details                                                                                                                                                                             |
| -------- | ------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend | `apps/web`          | **Built**    | Next.js 16, React 19, full page set (dashboard, kanban, threads, sprints, flows, activity, costs, settings). TanStack Query hooks for all domains. Mock data store for development. |
| API      | `apps/api`          | **Built**    | Hono on port 3001. CRUD routes for workspace, project, repository, thread, task, sprint, flow. Auth middleware. CORS.                                                               |
| Database | `packages/db`       | **Built**    | Drizzle schema for all core tables (26 tables). Running on local PostgreSQL via docker-compose.                                                                                     |
| Auth     | `packages/auth`     | **Built**    | Better Auth with email/password + GitHub OAuth.                                                                                                                                     |
| Types    | `packages/types`    | **Built**    | Shared types for workspace, project, repository, thread, task, sprint, agent, message.                                                                                              |
| CLI      | `apps/cli`          | **Scaffold** | Commander + Ink, basic command structure.                                                                                                                                           |
| Daemon   | `apps/daemon`       | **Stub**     | Directory structure only (agent/, git/, messaging/).                                                                                                                                |
| Sandbox  | `packages/sandbox`  | **Stub**     | index.ts + providers/ directory.                                                                                                                                                    |
| Realtime | `packages/realtime` | **Stub**     | index.ts only.                                                                                                                                                                      |
| Utils    | `packages/utils`    | **Stub**     | Empty.                                                                                                                                                                              |
| Tests    | Unit + E2E          | **Built**    | 51 Vitest tests, 5 Playwright tests.                                                                                                                                                |

### Frontend hook wiring status

| Hook file       | Real API | Mock fallback | Notes                                               |
| --------------- | -------- | ------------- | --------------------------------------------------- |
| `auth.ts`       | Yes      | -             | Better Auth integration                             |
| `workspace.ts`  | Yes      | -             | Full CRUD                                           |
| `project.ts`    | Yes      | Yes           | USE_REAL_API conditional                            |
| `repository.ts` | Yes      | Yes           | USE_REAL_API conditional                            |
| `thread.ts`     | Yes      | Yes           | USE_REAL_API conditional, no agent streaming yet    |
| `task.ts`       | Yes      | Yes           | USE_REAL_API conditional                            |
| `sprint.ts`     | Yes      | Yes           | USE_REAL_API conditional                            |
| `activity.ts`   | Yes      | Yes           | USE_REAL_API conditional                            |
| `cost.ts`       | Yes      | Yes           | USE_REAL_API conditional                            |
| `flow.ts`       | Yes      | Yes           | USE_REAL_API conditional                            |
| `dashboard.ts`  | Yes      | Yes           | USE_REAL_API conditional, aggregates other services |

---

## Target Architecture (end-state)

```
┌──────────────────────────────────────────────────────────────────────┐
│                         USER / BROWSER                               │
│  Next.js Web App (apps/web)  ←──WebSocket──→  Realtime Server       │
│  Port 3000                                    (PartyKit/custom)      │
└──────────┬───────────────────────────────────────────┬───────────────┘
           │ HTTP REST                                 │ WS: thread status,
           │                                           │ terminal PTY,
           │                                           │ agent messages
┌──────────▼───────────────────────────────────────────▼───────────────┐
│                      HONO API SERVER (apps/api)                      │
│                                                                      │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────────────────────┐ │
│  │ Better Auth  │  │ REST Routes  │  │ Webhook Routes              │ │
│  │ (email/pass, │  │ (all CRUD)   │  │ POST /api/daemon-event      │ │
│  │  GitHub      │  │              │  │ POST /api/webhooks/github   │ │
│  │  OAuth)      │  │              │  │                             │ │
│  └─────────────┘  └──────────────┘  └─────────────────────────────┘ │
│                                                                      │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────────────────────┐ │
│  │ ORPC CLI    │  │ Thread Queue │  │ Sandbox Manager              │ │
│  │ Contract    │  │ Processor    │  │ (create, setup, hibernate)   │ │
│  └─────────────┘  └──────────────┘  └─────────────────────────────┘ │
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
│  │  Fennec Daemon (packages/daemon)                               │  │
│  │  - Listens on Unix socket /tmp/fennec-daemon.sock              │  │
│  │  - Spawns AI agent CLIs (Claude Code, Gemini, Codex, etc.)     │  │
│  │  - Buffers agent output → POSTs to /api/daemon-event           │  │
│  │  - Retry with exponential backoff                              │  │
│  └────────────────────────────────────────────────────────────────┘  │
│                                                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌─────────────────────────┐    │
│  │ Claude Code  │  │ Gemini CLI   │  │ Codex / Amp / Opencode  │    │
│  │ (primary)    │  │              │  │                         │    │
│  └──────────────┘  └──────────────┘  └─────────────────────────┘    │
│                                                                      │
│  ┌──────────────┐  ┌──────────────────────────────────────────┐      │
│  │ MCP Server   │  │ Git repo clone + branch management       │      │
│  │ (fennec-mcp) │  └──────────────────────────────────────────┘      │
│  └──────────────┘                                                    │
└──────────────────────────────────────────────────────────────────────┘

CLI (apps/cli) ──ORPC──→ API Server
```

---

## Apps

| App           | Tech                                            | Purpose                                                  | Status       |
| ------------- | ----------------------------------------------- | -------------------------------------------------------- | ------------ |
| `apps/web`    | Next.js 16, React 19, Tailwind v4, Radix/shadcn | Main web app — threads, tasks, sprints, flows, dashboard | **Built**    |
| `apps/api`    | Hono, Node.js                                   | REST API server, auth, domain CRUD, webhook endpoints    | **Built**    |
| `apps/cli`    | Commander + Ink                                 | Terminal client for thread/task management               | **Scaffold** |
| `apps/daemon` | Node.js                                         | Background agent execution daemon (sandbox-side)         | **Stub**     |

## Packages

| Package             | Purpose                                                                | Status                |
| ------------------- | ---------------------------------------------------------------------- | --------------------- |
| `packages/db`       | Drizzle ORM schema, migrations, queries                                | **Built** (26 tables) |
| `packages/types`    | Shared TypeScript types                                                | **Built**             |
| `packages/auth`     | Better Auth config + client                                            | **Built**             |
| `packages/realtime` | WebSocket server for real-time updates                                 | **Stub**              |
| `packages/sandbox`  | Sandbox lifecycle: create, setup, git clone, daemon install, hibernate | **Stub**              |
| `packages/utils`    | Encryption, retry, error handling                                      | **Stub**              |

---

## Key Design Decisions

### 1. Separate API Server (Hono) instead of Next.js API Routes

Unlike terragon (which uses Next.js server actions + API routes), Fennec runs a standalone Hono server on port 3001. This enables:

- Independent scaling of API and frontend
- Cleaner separation of concerns
- Easier CLI and daemon integration (no Next.js dependency)

### 2. Workspace > Project > Repository Hierarchy

Fennec adds a multi-tenant workspace layer that terragon does not have:

- **Workspace**: Client/org isolation boundary. Users can belong to multiple workspaces.
- **Project**: A product or initiative within a workspace. Contains threads, tasks, sprints.
- **Repository**: GitHub repo linked to a project (many-to-one). Each thread targets a specific repository.

### 3. Sandbox-Based Agent Execution (from terragon)

Agents run inside isolated cloud sandboxes, not on the server:

- Security isolation — untrusted code runs in disposable VMs
- Persistent git state — each thread has its own sandbox with cloned repo
- Multi-agent support — different AI providers run as CLI processes

### 4. Daemon as IPC Bridge (from terragon)

The daemon inside each sandbox acts as a bridge:

- API sends commands via Unix socket -> Daemon spawns CLI -> CLI output is buffered and batched -> POSTed back to `/api/daemon-event`
- Decouples agent execution from web server
- Reliable message delivery with retry + exponential backoff

### 5. Thread as Universal Entry Point

Threads are where conversations become structured work:

- Thread creation -> sandbox boot -> daemon start -> agent spawn -> message streaming -> completion
- Multiple messages within a thread share the same sandbox and git branch
- Thread status machine: `draft -> queued -> booting -> working -> complete/failed`

### 6. Brain + Worker Agent Model (Fennec-specific)

For complex missions:

- **Brain agent**: Decomposes a mission into discrete tasks with dependencies
- **Worker agents**: Execute individual tasks in parallel sandboxes
- Tasks roll up into sprints for time-boxed delivery

---

## Core Execution Loop (to be built)

This is the critical path that connects threads to agent execution:

```
User sends message in thread
        │
        ▼
┌─────────────────┐
│ API: Create      │
│ threadMessage    │
│ Set thread       │
│ status=queued    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Queue Processor  │  ← Checks concurrency limits, rate limits
│ Pick next queued │
│ thread           │
└────────┬────────┘
         │
         ▼
┌─────────────────┐     ┌──────────────────────────┐
│ Sandbox Manager  │────→│ ISandboxProvider          │
│ getOrCreate      │     │ .getOrCreateSandbox()     │
│ sandbox          │     │ - Provision VM            │
└────────┬────────┘     │ - Clone repo (blobless)   │
         │              │ - Install daemon           │
         │              │ - Run setup script         │
         │              └──────────────────────────┘
         ▼
┌─────────────────┐
│ Send message to  │  ← Write to Unix socket /tmp/fennec-daemon.sock
│ daemon via Unix  │
│ socket           │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Daemon spawns    │  ← claude/gemini/codex CLI process
│ agent CLI        │
│ Buffers output   │
│ POSTs to API     │──→ POST /api/daemon-event
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ API receives     │
│ daemon events    │──→ Broadcast via WebSocket to frontend
│ Stores messages  │
│ Updates status   │
└─────────────────┘
```

---

## What Needs Building (ordered by priority)

### Phase 1: Agent Execution Pipeline (critical path)

**1.1 Daemon (`packages/daemon` or `apps/daemon`)**

Lift from terragon `packages/daemon`. Core files:

- `daemon.ts` — Main daemon class. Unix socket listener, agent process management, message buffering, POST to `/api/daemon-event`.
- `runtime.ts` — Unix socket read/write, process management.
- `retry.ts` — Exponential backoff for daemon-event POSTs.
- `claude.ts`, `gemini.ts`, `codex.ts`, `opencode.ts`, `amp.ts` — Agent CLI adapters (command construction, output parsing).
- `shared.ts` — Message schemas, daemon event types.
- `utils.ts` — Buffer management, process kill, idle watchdog.

Key adaptation: Replace `@terragon/*` imports with `@fennec/*`. The core daemon logic is provider-agnostic and lifts cleanly.

**1.2 Sandbox (`packages/sandbox`)**

Lift from terragon `packages/sandbox`. Core interfaces:

```typescript
interface ISandboxProvider {
  getSandboxOrNull(sandboxId: string): Promise<ISandboxSession | null>;
  getOrCreateSandbox(
    sandboxId: string | null,
    options: CreateSandboxOptions,
  ): Promise<ISandboxSession>;
  hibernateById(sandboxId: string): Promise<void>;
  extendLife(sandboxId: string): Promise<void>;
}

interface ISandboxSession {
  readonly sandboxId: string;
  readonly sandboxProvider: SandboxProvider;
  readonly homeDir: string;
  readonly repoDir: string;
  hibernate(): Promise<void>;
  runCommand(command: string, options?): Promise<string>;
  runBackgroundCommand(command: string, options?): Promise<void>;
  shutdown(): Promise<void>;
  readTextFile(path: string): Promise<string>;
  writeTextFile(path: string, content: string): Promise<void>;
}
```

Files to lift:

- `types.ts` — ISandboxProvider, ISandboxSession, CreateSandboxOptions, SandboxStatus, BootingSubstatus
- `provider.ts` — Provider factory (getSandboxProvider)
- `providers/docker-provider.ts` — For local development
- `providers/e2b-provider.ts` — For production
- `providers/mock-provider.ts` — For tests
- `sandbox.ts` — High-level orchestration (create sandbox, clone repo, install daemon, run setup)
- `setup.ts` — Setup script execution
- `env.ts` — Environment variable injection
- `daemon.ts` — Daemon install/start/stop within sandbox
- `commands/` — Git operations (clone, branch, commit, push, diff, pull)
- `mcp-config.ts` — MCP server configuration for agents

**1.3 API: Daemon Event Endpoint**

Add `POST /api/daemon-event` to `apps/api`:

- Receives buffered agent messages from daemon
- Stores as threadMessages in database
- Broadcasts to frontend via realtime package
- Updates thread status on completion/failure

**1.4 API: Thread Queue Processor**

Add queue processing to `apps/api`:

- Poll for `status=queued` threads
- Enforce concurrency limits per workspace
- Call sandbox manager to boot sandbox
- Send initial message to daemon
- Handle timeout and failure states

### Phase 2: Real-Time Communication

**2.1 Realtime Package (`packages/realtime`)**

Lift PartyKit broadcast pattern from terragon, or implement custom WebSocket server:

- **User channel**: Thread status updates, task updates, notifications
- **Sandbox channel**: Terminal PTY streaming (browser terminal -> sandbox)
- **Broadcast**: Server pushes daemon events to connected clients

Connect to existing `apps/web/src/lib/websocket.ts` client and `apps/web/src/contexts/websocket-context.tsx`.

### Phase 3: GitHub Integration

**3.1 GitHub App**

- GitHub App installation for repo access
- Webhook handler: `POST /api/webhooks/github` (push, PR events)
- OAuth token management per workspace

**3.2 Git Operations (within sandbox)**

- Blobless clone for fast startup
- Branch creation per thread (naming: `fennec/<thread-slug>`)
- Commit, push, PR creation on thread completion
- Upstream sync (pull/rebase)

### Phase 4: Frontend Wiring

Wire remaining mock-only hooks to real API:

- `sprint.ts` — API routes exist, just need hook updates
- `activity.ts` — Add API route + hook wiring
- `cost.ts` — Add API route + hook wiring
- `dashboard.ts` — Aggregate endpoint + hook wiring
- `flow.ts` — API routes exist, hook wiring needed

### Phase 5: CLI + Supporting Infrastructure

**5.1 CLI (`apps/cli`)**

- ORPC contract (lift pattern from terragon `packages/cli-api-contract`)
- Commands: `fennec thread create`, `fennec thread list`, `fennec task list`, `fennec status`
- Auth via API key

**5.2 MCP Server**

- Built-in MCP server for agent tool use within sandbox
- Tools: file read/write, terminal exec, web search, status update
- Lift pattern from terragon `packages/mcp-server`

**5.3 Environment Management**

- Per-repository environment variables (encrypted at rest)
- Setup scripts (`fennec-setup.sh` in repo root)
- Credential injection into sandbox

**5.4 Agent Configuration**

- Multi-agent definitions (which CLI, which model, which credentials)
- Custom system prompts per project/thread
- Credential management (encrypted storage, injection into sandbox)

### Phase 6: Fennec-Specific Features (not in terragon)

- **Cost intelligence**: Track token usage, compute time, cost per thread/task/project
- **Flow builder**: Visual automation pipelines (trigger -> action chains)
- **Brain agent**: Mission decomposition into parallel tasks
- **Sprint management**: Time-boxed task grouping with velocity tracking
- **Meeting notes -> tasks**: Parse meeting transcripts into structured task proposals

---

## Terragon Reuse Assessment (updated)

| Component              | Action        | Terragon Source                                                       | Notes                                                               |
| ---------------------- | ------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Daemon core            | **Lift**      | `packages/daemon/src/daemon.ts`, `runtime.ts`, `retry.ts`, `utils.ts` | Rename terragon -> fennec. Core logic is clean.                     |
| Agent CLI adapters     | **Lift**      | `packages/daemon/src/claude.ts`, `gemini.ts`, `codex.ts`, etc.        | Command construction + output parsing.                              |
| Sandbox interfaces     | **Lift**      | `packages/sandbox/src/types.ts`, `provider.ts`                        | ISandboxProvider, ISandboxSession.                                  |
| Sandbox providers      | **Lift**      | `packages/sandbox/src/providers/`                                     | Docker (dev), E2B (prod), Mock (test).                              |
| Sandbox orchestration  | **Lift**      | `packages/sandbox/src/sandbox.ts`, `setup.ts`, `daemon.ts`            | Create, clone, install, boot sequence.                              |
| Git commands           | **Lift**      | `packages/sandbox/src/commands/`                                      | All git operations within sandbox.                                  |
| MCP config             | **Lift**      | `packages/sandbox/src/mcp-config.ts`                                  | Agent MCP server setup.                                             |
| PartyKit broadcast     | **Lift**      | `apps/broadcast/`                                                     | WebSocket rooms pattern.                                            |
| ORPC contract          | **Lift**      | `packages/cli-api-contract/`                                          | CLI-server contract pattern.                                        |
| Retry/backoff          | **Lift**      | `packages/daemon/src/retry.ts`                                        | Generic retry with exponential backoff.                             |
| Encryption utils       | **Lift**      | `packages/utils/` (terragon)                                          | Token encryption at rest.                                           |
| Thread state machine   | **Adapt**     | terragon uses xstate                                                  | Fennec: simpler status enum initially, migrate to xstate if needed. |
| Queue processor        | **Adapt**     | `process-queued-thread` pattern in terragon server actions            | Adapt to Hono API route + background worker.                        |
| Daemon event handler   | **Adapt**     | `/api/daemon-event` route in terragon                                 | Port to Hono route in `apps/api`.                                   |
| GitHub integration     | **Adapt**     | terragon GitHub App + webhook handlers                                | Adapt to Fennec's repository model (many-to-one with projects).     |
| Environment management | **Adapt**     | `packages/sandbox/src/env.ts`                                         | Add workspace-level encrypted env vars.                             |
| Workspace hierarchy    | **Build new** | N/A                                                                   | Fennec-specific: Workspace > Project > Repository.                  |
| Cost tracking          | **Build new** | N/A                                                                   | Fennec-specific: token/compute cost aggregation.                    |
| Flow builder           | **Build new** | N/A                                                                   | Fennec-specific: automation pipelines.                              |
| Brain agent            | **Build new** | N/A                                                                   | Fennec-specific: mission decomposition.                             |
| Sprint management      | **Build new** | N/A                                                                   | Fennec-specific: time-boxed task groups.                            |

---

## Deployment Topology (target)

```
Host / VPS ──── apps/api (Hono, port 3001)
  │              apps/web (Next.js, port 3000)
  │
  ├─── PostgreSQL (local docker-compose or Neon/Supabase)
  ├─── Redis (optional, for queue processing)
  └─── PartyKit or custom WS server (realtime)

E2B / Docker ──── Sandboxes (per-thread)
  └─── Fennec Daemon + Agent CLI processes
```

For local development: `docker-compose up -d` gives PostgreSQL. Apps run via `pnpm dev` (turborepo). Sandboxes use Docker provider locally, E2B in production.
