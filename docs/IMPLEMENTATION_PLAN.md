# Fennec v2 Implementation Plan

> The definitive build guide for fennec-v2. Covers what is done, what to build next, and exactly how to build it.

---

## Completed Work

Everything below is built and working. Do not rebuild these.

### Foundation

- Monorepo scaffold (pnpm workspaces + Turborepo)
- TypeScript strict mode, ESLint, Prettier, lint-staged
- PostgreSQL + Drizzle ORM with full schema
- Better Auth (email/password + GitHub OAuth) with middleware
- Docker Compose for local PostgreSQL

### Database Schema (all tables)

`user`, `session`, `account`, `verification`, `workspace`, `workspaceMember`, `project`, `repository`, `thread`, `threadMessage`, `task`, `taskDependency`, `sprint`, `sprintTask`, `flow`, `flowTemplate`, `flowRun`, `flowApproval`, `activityEvent`, `costEvent`, `agentCredential`, `userSettings`, `featureFlag`, `userFeatureFlag`

### Backend API (Hono)

- `apps/api/src/routes/` -- workspace, project, repository, thread, task, sprint, flow
- `apps/api/src/services/` -- matching service layer for each route
- `apps/api/src/middleware/` -- auth, error-handler
- `apps/api/src/lib/` -- db connection, error classes
- CORS configured, running on port 3001

### Frontend (Next.js)

- Full page set: dashboard, kanban, threads, sprints, flows, activity, costs, settings
- TanStack Query hooks for all domains (`apps/web/src/api/`)
- Mock data store (`apps/web/src/api/mock/`) for development
- Contexts: query, workspace, project, sidebar, notification, websocket
- WebSocket client shell (`apps/web/src/lib/websocket.ts`)
- Auth pages (login, signup), middleware redirect

### Shared Packages

- `packages/types/` -- workspace, project, repository, thread, task, sprint, agent, message
- `packages/db/` -- full Drizzle schema with relations
- `packages/auth/` -- server + client exports
- `packages/sandbox/` -- stub with provider interfaces (e2b, daytona, docker)
- `packages/realtime/` -- stub index
- `packages/utils/` -- stub index

### Testing

- 51 Vitest unit tests (cache, utils, websocket, apiClient, mock store, middleware, hooks)
- 5 Playwright E2E tests (auth redirects, login/signup, navigation)

---

## What to Build Next

### Dependency Graph

```
Phase 1: Sandbox + Daemon (sequential, critical path)
  |
  +---> Phase 2: Agent Execution Pipeline (depends on Phase 1)
  |       |
  |       +---> Phase 3: Queue + Daemon Events (depends on Phase 2)
  |
  +---> Phase 4: Real-time System (can start after Phase 1)
  |
  +---> Phase 5: GitHub Integration (can start after Phase 1)

Phase 6: Frontend Real API Migration (independent, can start now)

Phase 7: Multi-Agent + Environment (depends on Phase 3)

Phase 8: CLI + Terminal PTY (depends on Phase 3 + 4)

Phase 9: Billing, Automations, Advanced (depends on all above)
```

**Parallel tracks:**

- Track A (critical): Phases 1 -> 2 -> 3
- Track B: Phase 4 (real-time) -- start anytime after Phase 1
- Track C: Phase 5 (GitHub) -- start anytime after Phase 1
- Track D: Phase 6 (API migration) -- start immediately

---

## Phase 1: Sandbox + Daemon Packages

**Goal:** Boot a cloud sandbox, install the daemon, and have the daemon communicate back to the server.

### 1A: Sandbox Package

The sandbox package stubs exist at `packages/sandbox/src/` but need real implementations.

**Files to create/modify:**

| Fennec target                              | Terragon source                                     | Action                                                      |
| ------------------------------------------ | --------------------------------------------------- | ----------------------------------------------------------- |
| `packages/sandbox/src/types.ts`            | `packages/sandbox/src/types.ts`                     | Lift directly. ISandboxProvider, ISandboxSession interfaces |
| `packages/sandbox/src/provider.ts`         | `packages/sandbox/src/provider.ts`                  | Lift, rename terragon references to fennec                  |
| `packages/sandbox/src/sandbox.ts`          | `packages/sandbox/src/sandbox.ts`                   | Lift. getOrCreateSandbox logic                              |
| `packages/sandbox/src/setup.ts`            | `packages/sandbox/src/setup.ts`                     | Adapt. Rename terragon to fennec in paths and scripts       |
| `packages/sandbox/src/daemon.ts`           | `packages/sandbox/src/daemon.ts`                    | Lift. installDaemon function                                |
| `packages/sandbox/src/env.ts`              | `packages/sandbox/src/env.ts`                       | Lift. getEnv for sandbox environment                        |
| `packages/sandbox/src/providers/e2b.ts`    | `packages/sandbox/src/providers/e2b.ts` (if exists) | Implement E2B provider against ISandboxProvider             |
| `packages/sandbox/src/providers/docker.ts` | N/A                                                 | Implement Docker provider for local dev                     |
| `packages/sandbox/src/index.ts`            | --                                                  | Update exports                                              |

**Context needed before starting:**

- Read all terragon sandbox source files to understand the provider interface contract
- Understand E2B SDK API (check `@e2b/code-interpreter` or `e2b` npm package)
- Review the sandbox lifecycle: create -> clone repo -> setup -> install daemon -> return session

**Done when:**

- `createSandbox({ provider: "e2b", repoUrl, branch })` boots a sandbox, clones the repo, and returns a session handle
- Docker provider works for local development without E2B credentials
- Unit tests pass for provider factory and sandbox lifecycle

### 1B: Daemon Package

The daemon runs inside the sandbox. It receives commands over a Unix socket, spawns agent processes, and POSTs results back to the Fennec API.

**Files to create/modify:**

| Fennec target                    | Terragon source                  | Action                                              |
| -------------------------------- | -------------------------------- | --------------------------------------------------- |
| `packages/daemon/src/daemon.ts`  | `packages/daemon/src/daemon.ts`  | Lift, rename TerragonDaemon to FennecDaemon         |
| `packages/daemon/src/runtime.ts` | `packages/daemon/src/runtime.ts` | Lift directly. Unix socket server, process spawning |
| `packages/daemon/src/shared.ts`  | `packages/daemon/src/shared.ts`  | Adapt message types to fennec schema                |
| `packages/daemon/src/retry.ts`   | `packages/daemon/src/retry.ts`   | Lift directly. RetryBackoff class                   |
| `packages/daemon/src/claude.ts`  | `packages/daemon/src/claude.ts`  | Lift directly. Claude Code command builder          |
| `packages/daemon/src/utils.ts`   | `packages/daemon/src/utils.ts`   | Lift directly                                       |
| `packages/daemon/src/index.ts`   | --                               | Create exports                                      |
| `packages/daemon/package.json`   | --                               | Create with dependencies                            |

**Context needed before starting:**

- Read all terragon daemon source files end-to-end
- Understand the IPC protocol: what messages flow over the Unix socket
- Understand how the daemon POSTs events back to the server (URL, auth, payload format)
- Review retry.ts to understand backoff strategy

**Done when:**

- FennecDaemon can start, listen on a Unix socket, spawn a Claude Code process, capture output, and POST messages to a configurable endpoint
- Retry with exponential backoff works for failed HTTP POSTs
- Idle watchdog shuts down after configurable timeout
- Can be built and bundled for deployment into sandbox

---

## Phase 2: Agent Execution Pipeline

**Goal:** Wire the full flow: user creates thread -> sandbox boots -> daemon starts -> agent works -> messages stream back.

**Files to create/modify:**

| Fennec target                              | Terragon source                                  | Action                                                              |
| ------------------------------------------ | ------------------------------------------------ | ------------------------------------------------------------------- |
| `apps/api/src/services/execution.ts`       | `apps/www/src/server-lib/new-thread-internal.ts` | Adapt. Orchestration: create thread -> boot sandbox -> start daemon |
| `apps/api/src/services/sandbox-manager.ts` | N/A                                              | New. Manage sandbox pool, track active sandboxes                    |
| `packages/types/src/execution.ts`          | --                                               | New. ExecutionState, SandboxSession types                           |
| `packages/types/src/daemon.ts`             | `packages/daemon/src/shared.ts`                  | Mirror daemon message types for API side                            |

**Context needed before starting:**

- Read terragon `new-thread-internal.ts` to understand the full creation flow
- Understand thread status transitions: `queued -> booting -> working -> complete/error`
- Map out the exact sequence: API receives "create thread" -> what happens step by step

**Done when:**

- Creating a thread via API triggers sandbox creation and daemon startup
- Thread status updates correctly through each state
- Agent output appears in thread messages table
- Error states are handled (sandbox boot failure, daemon crash)

---

## Phase 3: Queue Processing + Daemon Events

**Goal:** Handle concurrent thread execution with rate limiting, and process daemon event callbacks.

### 3A: Daemon Event Handler

| Fennec target                           | Terragon source                                  | Action                                              |
| --------------------------------------- | ------------------------------------------------ | --------------------------------------------------- |
| `apps/api/src/routes/daemon-event.ts`   | `apps/www/src/server-lib/handle-daemon-event.ts` | Adapt. POST /api/daemon-event route                 |
| `apps/api/src/services/daemon-event.ts` | Same                                             | Service layer: parse messages, update DB, broadcast |

**Message types to handle:**

- `assistant_message` -- agent text output -> insert into threadMessage
- `tool_use` / `tool_result` -- agent tool calls -> insert into threadMessage
- `completion` -- agent finished -> update thread status, trigger git checkpoint
- `error` -- agent error -> update thread status
- `cost` -- token usage -> insert into costEvent

### 3B: Queue Processor

| Fennec target                    | Terragon source                                    | Action                                         |
| -------------------------------- | -------------------------------------------------- | ---------------------------------------------- |
| `apps/api/src/services/queue.ts` | `apps/www/src/server-lib/process-queued-thread.ts` | Adapt. Queue processor with concurrency limits |

**Key behaviors:**

- Poll for threads with status `queued`
- Respect per-user and global concurrency limits
- Rate limit sandbox creation
- Retry failed boots with backoff
- Dead letter queue for permanently failed threads

**Done when:**

- Multiple threads can be queued and executed concurrently up to the limit
- Daemon events are received, parsed, and stored correctly
- Thread messages appear in real-time as the agent works
- Completion triggers status transition and optional git operations

---

## Phase 4: Real-time System

**Goal:** Push live updates to the browser as agents work.

**Can be parallelized with Phases 2-3.**

| Fennec target                                    | Terragon source                           | Action                                  |
| ------------------------------------------------ | ----------------------------------------- | --------------------------------------- |
| `apps/api/src/routes/ws.ts` or `apps/broadcast/` | `apps/broadcast/src/server.ts`            | Lift BroadcastServer, adapt auth        |
| `apps/api/src/services/broadcast.ts`             | `packages/shared/src/broadcast-server.ts` | Adapt. Server-side publish helper       |
| `packages/realtime/src/index.ts`                 | --                                        | Update with real implementation         |
| `packages/types/src/broadcast.ts`                | `packages/types/src/broadcast.ts`         | Lift broadcast event types              |
| `apps/web/src/lib/websocket.ts`                  | --                                        | Already exists, wire to real server     |
| `apps/web/src/contexts/websocket-context.tsx`    | --                                        | Already exists, wire query invalidation |

**Architecture decision:** PartyKit (separate deploy) vs custom WebSocket on the Hono server. Start with Hono WebSocket upgrade for simplicity; move to PartyKit if scaling demands it.

**Done when:**

- Browser receives live thread message updates without polling
- Thread status changes push to all connected clients
- Query invalidation triggers UI updates automatically
- Reconnection works after network drops

---

## Phase 5: GitHub Integration

**Goal:** Clone repos into sandboxes, create branches, commit, push, and open PRs.

**Can be parallelized with Phases 2-3.**

| Fennec target                             | Terragon source                                      | Action                            |
| ----------------------------------------- | ---------------------------------------------------- | --------------------------------- |
| `apps/api/src/services/github.ts`         | `apps/www/src/server-lib/github-app.ts`              | Lift. GitHub App token management |
| `apps/api/src/services/git-operations.ts` | `apps/www/src/server-lib/checkpoint-thread.ts`       | Lift. Commit, push, PR creation   |
| `apps/api/src/services/branch-naming.ts`  | `apps/www/src/server-lib/generate-branch-name.ts`    | Lift directly                     |
| `apps/api/src/services/commit-message.ts` | `apps/www/src/server-lib/generate-commit-message.ts` | Lift directly                     |
| `apps/api/src/services/pr-content.ts`     | `apps/www/src/server-lib/generate-pr-content.ts`     | Lift directly                     |
| `apps/api/src/routes/github-webhook.ts`   | --                                                   | New. Handle PR events, @mentions  |
| `packages/types/src/github.ts`            | --                                                   | New. GitHub-related types         |

**Context needed before starting:**

- Set up a GitHub App (or use existing terragon app config as reference)
- Understand installation token flow: App -> installation -> token -> API calls
- Read checkpoint-thread.ts to understand the git checkpoint flow

**Done when:**

- Repos clone into sandboxes using GitHub App installation tokens
- Agent completion triggers: git add -> commit (AI message) -> push -> create draft PR
- Branch naming follows convention (`fennec/<thread-slug>`)
- PR body is AI-generated from the diff
- GitHub webhooks can trigger new threads from @mentions

---

## Phase 6: Frontend Real API Migration

**Goal:** Replace remaining mock-backed hooks with real API calls.

**Can start immediately. No dependencies on other phases.**

**Hooks already on real API:** workspaces, projects, repositories, threads, tasks, sprints, flows

**Hooks still on mock data (need migration):**

| Hook file                       | What to wire                                     |
| ------------------------------- | ------------------------------------------------ |
| `apps/web/src/api/dashboard.ts` | Aggregate endpoint or compose from existing APIs |
| `apps/web/src/api/activity.ts`  | Wire to activityEvent table via API route        |
| `apps/web/src/api/cost.ts`      | Wire to costEvent table via API route            |

**For each hook:**

1. Create API route in `apps/api/src/routes/` if not exists
2. Create service in `apps/api/src/services/` if not exists
3. Update the hook in `apps/web/src/api/` to call real endpoint
4. Remove corresponding mock data from `apps/web/src/api/mock/`

**Done when:**

- All TanStack Query hooks hit real API endpoints
- Mock store can be deleted entirely
- All existing tests still pass (update as needed)

---

## Phase 7: Multi-Agent + Environment Management

**Depends on Phase 3 (queue + daemon events working).**

### 7A: Multi-Agent Support

| Fennec target                     | Terragon source                             | Action                         |
| --------------------------------- | ------------------------------------------- | ------------------------------ |
| `packages/daemon/src/gemini.ts`   | `packages/daemon/src/gemini.ts` (if exists) | Lift/create Gemini handler     |
| `packages/daemon/src/codex.ts`    | --                                          | New. Codex agent handler       |
| `packages/daemon/src/amp.ts`      | --                                          | New. Amp agent handler         |
| `packages/daemon/src/opencode.ts` | --                                          | New. Opencode handler          |
| `packages/types/src/agent.ts`     | --                                          | Update with all provider types |

Each agent handler implements: build command -> spawn process -> parse output -> emit messages.

### 7B: Environment Management

| Fennec target                          | Action                                                 |
| -------------------------------------- | ------------------------------------------------------ |
| `apps/api/src/services/environment.ts` | Per-repo env var management (encrypted)                |
| `apps/api/src/routes/environment.ts`   | CRUD routes for env vars                               |
| `packages/utils/src/encryption.ts`     | Lift from terragon `packages/utils/src/encryption.ts`  |
| `apps/web/src/api/environment.ts`      | TanStack Query hooks                                   |
| Settings page updates                  | Env var editor, setup script editor, MCP config editor |

**Done when:**

- Users can select agent provider per thread
- Each provider spawns correctly and output is captured
- Per-repo environment variables are stored encrypted and injected into sandboxes
- Setup scripts run during sandbox boot

---

## Phase 8: CLI + Terminal PTY

**Depends on Phase 3 (execution pipeline) + Phase 4 (real-time).**

### 8A: CLI

| Fennec target                | Action                                          |
| ---------------------------- | ----------------------------------------------- |
| `apps/cli/src/index.ts`      | Commander entry point                           |
| `apps/cli/src/commands/`     | thread create/list/show/stop, auth login/logout |
| `apps/cli/src/ui/`           | Ink components for thread streaming             |
| `apps/cli/src/lib/client.ts` | API client (same base as web)                   |

### 8B: Terminal PTY

| Fennec target                          | Terragon source                 | Action                     |
| -------------------------------------- | ------------------------------- | -------------------------- |
| Broadcast sandbox party                | `apps/broadcast/src/sandbox.ts` | Lift. PTY WebSocket bridge |
| `apps/web/src/components/terminal.tsx` | --                              | New. xterm.js component    |

**Done when:**

- `fennec thread create "Fix the login bug"` creates a thread and streams output
- `fennec thread list` shows active threads with status
- Browser terminal component connects to sandbox PTY
- Terminal shows live sandbox shell output

---

## Phase 9: Billing, Automations, Advanced

**Depends on everything above being stable.**

### 9A: Billing

- Stripe integration via Better Auth plugin
- Usage metering (tokens, sandbox minutes)
- Credit system with top-up
- Subscription tiers

### 9B: Automations

- Cron-triggered threads (scheduled runs)
- PR-triggered threads (on PR open, review request)
- Flow execution engine (multi-step workflows)
- Automation CRUD UI

### 9C: Advanced Features

- Thread forking (branch a conversation)
- Multi-model racing (run same prompt on multiple agents)
- Scheduled threads (run at specific time)
- Session checkpoints (save/restore sandbox state)
- MCP server (built-in tool server for agents in sandbox)

---

## Quick Reference

### Key Commands

```bash
pnpm dev                    # Start all services (web :3000, api :3001)
pnpm build                  # Build all packages and apps
pnpm lint:fix               # Lint + auto-fix
pnpm typecheck              # Type check all
pnpm test                   # Run Vitest unit tests
pnpm test:e2e               # Run Playwright E2E tests
docker compose up -d        # Start local PostgreSQL
pnpm drizzle-kit push       # Push schema to database
```

### Key File Paths

```
# API server
apps/api/src/index.ts                    # Hono app entry
apps/api/src/routes/*.ts                 # Route handlers
apps/api/src/services/*.ts               # Business logic
apps/api/src/middleware/*.ts              # Auth, error handling

# Frontend
apps/web/src/api/*.ts                    # TanStack Query hooks
apps/web/src/api/mock/                   # Mock data (to be removed)
apps/web/src/lib/                        # Utilities, clients
apps/web/src/contexts/                   # React context providers
apps/web/src/components/                 # UI components

# Shared packages
packages/types/src/                      # Shared TypeScript types
packages/db/src/schema/                  # Drizzle schema files
packages/auth/src/                       # Better Auth config
packages/sandbox/src/                    # Sandbox providers (stub)
packages/daemon/src/                     # Daemon (to build)
packages/realtime/src/                   # Real-time (stub)
packages/utils/src/                      # Shared utilities (stub)

# Terragon reference
/Users/krtinshet/Development/terragon-labs/terragon-oss/
```

### Patterns to Follow

**API route pattern** (Hono):

```typescript
// apps/api/src/routes/example.ts
import { Hono } from "hono";
const app = new Hono();
app.get("/", async (c) => {
  /* call service, return json */
});
export default app;
```

**TanStack Query hook pattern:**

```typescript
// apps/web/src/api/example.ts
export function useGetExamples(projectId: string) {
  const query = useQuery({
    queryKey: ["examples", projectId],
    queryFn: () => apiFetch(`/projects/${projectId}/examples`),
    enabled: !!projectId,
  });
  return useMemo(
    () => ({
      examples: query.data ?? [],
      examplesLoading: query.isLoading,
      examplesError: query.error,
      examplesEmpty: !query.isLoading && (query.data ?? []).length === 0,
    }),
    [query.data, query.isLoading, query.error],
  );
}
```

**DB schema pattern** (Drizzle):

```typescript
// packages/db/src/schema/example.ts
import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
export const example = pgTable("example", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
```

### Thread Status State Machine

```
queued -> booting -> working -> complete
                  |         \-> error
                  \-> error (boot failure)
```

### Environment Variables

```
DATABASE_URL=postgresql://...
BETTER_AUTH_SECRET=...
BETTER_AUTH_URL=http://localhost:3000
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...
E2B_API_KEY=...                          # Phase 1
GITHUB_APP_ID=...                        # Phase 5
GITHUB_APP_PRIVATE_KEY=...               # Phase 5
STRIPE_SECRET_KEY=...                    # Phase 9
```
