# Architecture Overview

> Fennec v2 — AI-native development operating system.
> Last updated: 2026-02-14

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
│  Next.js Web App (apps/web)                                          │
│  Port 3000                                                           │
│                                                                      │
│  ┌──────────────────────┐  ┌──────────────────────────────────────┐ │
│  │ Chat Panel            │  │ Terminal Panel (xterm.js)            │ │
│  │ - Agent output stream │  │ - Full PTY access to sandbox shell  │ │
│  │ - Tool call rendering │  │ - Runs independently of agent       │ │
│  │ - Follow-up messages  │  │ - Extends sandbox lifetime on use   │ │
│  └──────────┬───────────┘  └───────────────────┬──────────────────┘ │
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
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────────────────────┐ │
│  │ Session      │  │ Thread Queue │  │ Sandbox Manager              │ │
│  │ Lock Manager │  │ Processor    │  │ (create, setup, hibernate)   │ │
│  └─────────────┘  └──────────────┘  └─────────────────────────────┘ │
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐    │
│  │ Realtime Server (packages/realtime, Hono WS adapter)         │    │
│  │ Channels: thread:<id>, sandbox:<id>:<provider>, user:<id>    │    │
│  │ - Broadcasts daemon events to browser                        │    │
│  │ - Proxies PTY I/O to sandbox                                 │    │
│  │ - Heartbeat, reconnection, idle cleanup                      │    │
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
│  │  Fennec Daemon (packages/daemon)                               │  │
│  │  - Listens on Unix socket /tmp/fennec-daemon.sock              │  │
│  │  - Spawns AI agent CLIs (Claude Code, Gemini, Codex, etc.)     │  │
│  │  - Supports --resume <sessionId> for conversation continuity   │  │
│  │  - Buffers agent output → POSTs to /api/daemon-event           │  │
│  │  - Captures session_id from agent output for resume            │  │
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
│  │ (fennec-mcp) │  │ PTY access via sandbox provider SDK      │      │
│  └──────────────┘  └──────────────────────────────────────────┘      │
└──────────────────────────────────────────────────────────────────────┘

CLI (apps/cli):
  fennec thread/task/sprint  ──ORPC──→  API Server
  fennec session pull/push   ──REST──→  API Server
    └── Pulls branch + transcript to local
    └── User runs: claude --resume <sessionId>
    └── Push syncs git + transcript back to cloud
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
- Thread status machine:

```
draft → queued → booting → working → awaiting_input → working → ... → complete/failed
                                          │                ▲
                                          │                │
                                     agent finishes    user sends
                                     its turn          follow-up
                                          │
                                          └──→ locked (local CLI session)
```

Status values: `draft`, `queued`, `booting`, `working`, `awaiting_input`, `locked`, `complete`, `failed`

### 6. Session Continuity via `--resume`

Agents maintain conversation context across turns within a thread:

- Daemon captures `session_id` from agent stream-json output
- Stored on thread record in DB
- Subsequent messages spawn agent with `claude --resume <sessionId>`
- Full context preserved — agent remembers previous turns, file edits, decisions
- Session ID may change across turns (Claude Code manages this internally)

### 7. Session Locking for Cloud/Local Isolation

A thread can be worked on from the cloud (web app) or locally (CLI pull), but never both simultaneously:

- `local` lock: acquired by `fennec session pull`, released by `fennec session push`
- `cloud` lock: acquired by queue processor when dispatching to daemon, released on turn complete
- Stale lock timeout: 24 hours with no activity → auto-expires
- Prevents conflicts between local git changes and sandbox git state

### 8. Brain + Worker Agent Model (Fennec-specific)

For complex missions:

- **Brain agent**: Decomposes a mission into discrete tasks with dependencies
- **Worker agents**: Execute individual tasks in parallel sandboxes
- Tasks roll up into sprints for time-boxed delivery

---

## Core Execution Loop (to be built)

This is the critical path that connects threads to agent execution:

```
User sends message in thread (web or CLI)
        │
        ▼
┌─────────────────┐
│ API: Create      │
│ threadMessage    │
│ If agent working │──→ Queue message (status=queued), wait for turn
│ else set thread  │
│ status=queued    │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Check lock       │  ← Fail if lockedBy is set (local CLI session active)
│ Acquire cloud    │
│ lock             │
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
│ Send message to  │  ← If thread.sessionId exists:
│ daemon via Unix  │      claude --resume <sessionId> -p
│ socket           │    Else:
│                  │      claude -p (new session)
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Daemon spawns    │  ← claude/gemini/codex CLI process
│ agent CLI        │
│ Buffers output   │
│ Captures         │
│ session_id       │
│ POSTs to API     │──→ POST /api/daemon-event
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ API receives     │──→ Store as threadMessages (source="cloud")
│ daemon events    │──→ Update thread.sessionId from agent output
│                  │──→ Broadcast via WebSocket to frontend
│ On turn complete:│
│ - status →       │
│   awaiting_input │
│ - Release cloud  │
│   lock           │
│ - Check queued   │──→ If queued message exists, dispatch immediately
│   messages       │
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

### Phase 5: Session Continuity & Web Agent Interaction

> Full design: `docs/plans/2026-02-14-session-sync-and-web-agent-interaction-design.md`

**5.1 Session Continuity**

- Daemon captures `session_id` from agent stream-json output
- Store `sessionId`, `sandboxId`, `sandboxProvider` on thread record
- Daemon sends `--resume <sessionId>` on follow-up messages
- Thread status machine gains `awaiting_input` state between agent turns

**5.2 Web-Based Agent Interaction**

Conversational turn model matching Claude Code UX:

- User sends message → daemon spawns `claude --resume` → output streams via WebSocket → agent finishes → user sends follow-up
- Messages sent during agent turn are queued, dispatched when turn completes
- Agent output events: `system`, `assistant`, `tool_use`, `tool_result`, `result`
- User can stop agent mid-turn (daemon kills process), then redirect

**5.3 Sandbox Terminal (Web)**

Browser-based terminal access to sandbox shell via xterm.js:

- WebSocket PTY proxy: `sandbox-pty-connect`, `sandbox-pty-input`, `sandbox-pty-resize`
- Lifted from Terragon's PartyKit sandbox pattern (`apps/broadcast/src/sandbox.ts`)
- Uses sandbox provider SDK for PTY lifecycle (E2B: `sandbox.pty.create/sendInput/resize/kill`)
- Extends sandbox timeout on terminal activity
- Runs independently of agent — user can explore sandbox while agent works

**5.4 Realtime Server (`packages/realtime`)**

WebSocket channel manager running inside Hono API server:

- Channels: `thread:<id>`, `sandbox:<id>:<provider>`, `user:<id>`
- Thread channel: broadcasts daemon events, status changes, turn completion
- Sandbox channel: proxies PTY I/O between browser and sandbox
- User channel: notifications (thread status updates, etc.)
- Heartbeat ping/pong every 30s, 5min idle cleanup for sandbox channels
- Hono WS adapter initially; PartyKit adapter available for horizontal scale

**5.5 Session Lock & Daemon Event Endpoints**

New API routes for session management:

- `POST /api/threads/:id/lock` — acquire local/cloud lock
- `DELETE /api/threads/:id/lock` — release lock
- `GET /api/threads/:id/session` — fetch full session data (for CLI pull)
- `POST /api/threads/:id/messages/sync` — upload local transcript entries
- `POST /api/daemon-event` — receive buffered agent output from daemon
- `POST /api/sandbox/:id/keepalive` — extend sandbox timeout

**5.6 DB Schema Additions**

Thread table:

- `sessionId`, `sandboxId`, `sandboxProvider` — session continuity
- `lockedBy`, `lockType`, `lockedAt` — session locking

New `sessionSync` table — audit trail for CLI pull/push operations.

ThreadMessage table:

- `source` — "web" | "cloud" | "local" | "system"
- `agentSessionId` — which Claude Code session produced the message

### Phase 6: CLI Session Sync & Supporting Infrastructure

> Full design: `docs/plans/2026-02-14-session-sync-and-web-agent-interaction-design.md`

**6.1 CLI Session Sync (`apps/cli`)**

Pull cloud sessions to local, work with native Claude Code, push back:

```
fennec session pull <thread-id>   # Clone branch + download transcript + acquire lock
fennec session push               # Git push + upload new transcript entries + release lock
fennec session status             # Show sync state, uncommitted changes, lock info
fennec session end                # Push + set thread to awaiting_input or complete
```

Pull flow: acquire lock → fetch session metadata → clone/checkout branch → write `.jsonl` transcript to `~/.claude/projects/` → write manifest → user runs `claude --resume <sessionId>` natively.

Push flow: commit + push git changes → parse new `.jsonl` entries → `POST /api/threads/:id/messages/sync` → release lock.

Local directory: `~/.fennec/sessions/<thread-id>/` (manifest + repo clone).

**6.2 CLI Core Commands**

- ORPC contract (lift pattern from terragon `packages/cli-api-contract`)
- Commands: `fennec thread create`, `fennec thread list`, `fennec task list`, `fennec status`
- Auth: `fennec auth login` (browser OAuth) or `fennec auth login --token <key>`

**6.3 MCP Server**

- Built-in MCP server for agent tool use within sandbox
- Tools: file read/write, terminal exec, web search, status update
- Lift pattern from terragon `packages/mcp-server`

**6.4 Environment Management**

- Per-repository environment variables (encrypted at rest)
- Setup scripts (`fennec-setup.sh` in repo root)
- Credential injection into sandbox

**6.5 Agent Configuration**

- Multi-agent definitions (which CLI, which model, which credentials)
- Custom system prompts per project/thread
- Credential management (encrypted storage, injection into sandbox)

### Phase 7: Fennec-Specific Features (not in terragon)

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
| PTY terminal proxy     | **Lift**      | `apps/broadcast/src/sandbox.ts`                                       | SandboxParty PTY lifecycle, I/O proxy, idle cleanup.                |
| xterm.js terminal UI   | **Lift**      | `apps/www/src/components/terminal/`                                   | `sandbox-terminal-embedded.tsx`, `xterm-terminal.tsx`.              |
| PartyKit broadcast     | **Adapt**     | `apps/broadcast/`                                                     | Adapt room pattern to Hono WS adapter. PartyKit for scale later.    |
| ORPC contract          | **Lift**      | `packages/cli-api-contract/`                                          | CLI-server contract pattern.                                        |
| Retry/backoff          | **Lift**      | `packages/daemon/src/retry.ts`                                        | Generic retry with exponential backoff.                             |
| Encryption utils       | **Lift**      | `packages/utils/` (terragon)                                          | Token encryption at rest.                                           |
| Thread state machine   | **Adapt**     | terragon uses xstate                                                  | Fennec: simpler status enum initially, migrate to xstate if needed. |
| Queue processor        | **Adapt**     | `process-queued-thread` pattern in terragon server actions            | Adapt to Hono API route + background worker.                        |
| Daemon event handler   | **Adapt**     | `/api/daemon-event` route in terragon                                 | Port to Hono route. Add sessionId capture + WS broadcast.           |
| Session ID capture     | **Adapt**     | `packages/daemon/src/claude.ts` (`--resume` flag)                     | Already supports sessionId. Add capture + POST to API.              |
| GitHub integration     | **Adapt**     | terragon GitHub App + webhook handlers                                | Adapt to Fennec's repository model (many-to-one with projects).     |
| Environment management | **Adapt**     | `packages/sandbox/src/env.ts`                                         | Add workspace-level encrypted env vars.                             |
| Workspace hierarchy    | **Build new** | N/A                                                                   | Fennec-specific: Workspace > Project > Repository.                  |
| Cost tracking          | **Build new** | N/A                                                                   | Fennec-specific: token/compute cost aggregation.                    |
| Flow builder           | **Build new** | N/A                                                                   | Fennec-specific: automation pipelines.                              |
| Brain agent            | **Build new** | N/A                                                                   | Fennec-specific: mission decomposition.                             |
| Sprint management      | **Build new** | N/A                                                                   | Fennec-specific: time-boxed task groups.                            |
| CLI session sync       | **Build new** | N/A                                                                   | Fennec-specific: pull/push sessions, transcript sync, locking.      |
| Realtime server        | **Build new** | N/A (adapts PartyKit pattern)                                         | Hono WS adapter, channel manager, thread/sandbox/user channels.     |
| Session locking        | **Build new** | N/A                                                                   | Thread lock for cloud/local isolation, stale timeout.               |

---

## Deployment Topology (target)

```
Host / VPS
  ├─── apps/api (Hono, port 3001)
  │      ├── REST API routes
  │      ├── WebSocket server (packages/realtime via Hono WS adapter)
  │      │     ├── thread:<id> channels (agent chat streaming)
  │      │     ├── sandbox:<id>:<provider> channels (PTY terminal proxy)
  │      │     └── user:<id> channels (notifications)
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
  ├─── Agent CLI processes (Claude Code, Gemini, etc.)
  ├─── PTY access via sandbox provider SDK (for web terminal)
  └─── Git repo clone + branch (syncs with local CLI sessions)

CLI (local machine)
  ├─── fennec auth login (OAuth / API key)
  ├─── fennec session pull/push (git + transcript sync with locking)
  └─── claude --resume <sessionId> (native agent CLI interaction)
```

For local development: `docker-compose up -d` gives PostgreSQL. Apps run via `pnpm dev` (turborepo). Sandboxes use Docker provider locally, E2B in production.
