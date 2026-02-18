# Fennec v2 Implementation Plan

> The definitive build guide for fennec-v2. Covers what is done, what to build next, and exactly how to build it.
> Last updated: 2026-02-14
>
> **Detailed project management:** [`docs/project-management/`](./project-management/README.md) — epics, stories, tasks, acceptance criteria, sprint plans.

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

- `apps/api/src/routes/` — workspace, project, repository, thread, task, sprint, flow
- `apps/api/src/services/` — matching service layer for each route
- `apps/api/src/middleware/` — auth, error-handler
- `apps/api/src/lib/` — db connection, error classes
- CORS configured, running on port 3001

### Frontend (Next.js)

- Full page set: dashboard, kanban, threads, sprints, flows, activity, costs, settings
- TanStack Query hooks for all domains (`apps/web/src/api/`)
- Mock data store (`apps/web/src/api/mock/`) for development
- Contexts: query, workspace, project, sidebar, notification, websocket
- WebSocket client shell (`apps/web/src/lib/websocket.ts`)
- Auth pages (login, signup), middleware redirect

### Shared Packages

- `packages/types/` — workspace, project, repository, thread, task, sprint, agent, message
- `packages/db/` — full Drizzle schema with relations
- `packages/auth/` — server + client exports
- `packages/sandbox/` — stub with provider interfaces (e2b, daytona, docker)
- `packages/realtime/` — stub index
- `packages/utils/` — stub index

### Testing

- 51 Vitest unit tests (cache, utils, websocket, apiClient, mock store, middleware, hooks)
- 5 Playwright E2E tests (auth redirects, login/signup, navigation)

---

## Roadmap Overview

### Dependency Graph

```
Phase 1: Core Execution Pipeline (critical path)
  │
  ├──→ Phase 2: Realtime & Streaming (depends on Phase 1)
  │       │
  │       ├──→ Phase 4: Session Continuity + Web Interaction (depends on 1+2)
  │       │       │
  │       │       ├──→ Phase 5: CLI & Session Sync (depends on 1+4)
  │       │       │
  │       │       └──→ Phase 8: Intelligence & Automation (depends on 1-4)
  │       │               │
  │       │               └──→ Phase 9: Production Readiness (depends on all)
  │       │
  │       └──→ Phase 7: Frontend Completion (depends on 2+3)
  │
  ├──→ Phase 3: GitHub Integration (parallel with Phase 2)
  │
  └──→ Phase 6: Multi-Agent & Environment (depends on Phase 1 only)
```

### Parallel Tracks

- **Track A (Critical Path):** Phase 1 → 2 → 4 → 5
- **Track B (GitHub):** Phase 3 (parallel with Phase 2)
- **Track C (Agent Diversity):** Phase 6 (after Phase 1)
- **Track D (Frontend):** Phase 7 (after Phase 3)
- **Track E (Intelligence):** Phase 8 (after Phases 1-4 stable)
- **Track F (Launch):** Phase 9 (last)

### Sprint Calendar

| Sprint | Weeks | Focus                                     | Epics         |
| ------ | ----- | ----------------------------------------- | ------------- |
| SPR-01 | 1-2   | Sandbox + Daemon                          | E01, E02      |
| SPR-02 | 3-4   | Execution Pipeline + Daemon Completion    | E02, E03      |
| SPR-03 | 5-6   | Realtime + GitHub App                     | E04, E05, E06 |
| SPR-04 | 7-8   | Git Ops + Session Continuity + Web Chat   | E07, E08, E09 |
| SPR-05 | 9-10  | Terminal + CLI Core + Web Chat Completion | E09, E10, E11 |
| SPR-06 | 11-12 | Session Sync + Multi-Agent                | E12, E13      |
| SPR-07 | 13-14 | Environment + Mock Removal                | E14, E15      |
| SPR-08 | 15-16 | Thread View Redesign + Command Bar        | E16, E17      |
| SPR-09 | 17-18 | Cost Intelligence + Brain Agent           | E18, E19      |
| SPR-10 | 19-20 | Flow Builder + Billing                    | E20, E21      |
| SPR-11 | 21-22 | Observability + Documentation             | E22, E23      |

**Total: 11 sprints, 22 weeks (~5.5 months)**

---

## Phase 1: Core Execution Pipeline

> **Status:** Not started | **Sprints:** SPR-01, SPR-02 | **Priority:** Critical path
> **Detail:** [`docs/project-management/phase-1-core-execution-pipeline/`](./project-management/phase-1-core-execution-pipeline/README.md)

**Goal:** Boot a cloud sandbox, install the daemon, spawn an agent, and stream output back to the API.

### E01 — Sandbox Package (SPR-01)

Lift from terragon `packages/sandbox`. Implement provider abstraction (ISandboxProvider, ISandboxSession), Docker provider for local dev, E2B provider for production, and sandbox orchestration (create → clone → setup → daemon install → return session).

**Files:** `packages/sandbox/src/{types,provider,sandbox,setup,env,daemon}.ts`, `packages/sandbox/src/providers/{docker,e2b,mock}.ts`

**Done when:** `createSandbox({ provider: "docker" })` boots a container, clones a repo, installs daemon, returns a session.

### E02 — Daemon Package (SPR-01, SPR-02)

Lift from terragon `packages/daemon`. FennecDaemon class with Unix socket server, Claude Code agent adapter (with `--resume` support), message buffering with 1s debounce, retry with exponential backoff, idle watchdog.

**Files:** `packages/daemon/src/{daemon,runtime,shared,retry,utils,claude}.ts`

**Done when:** Daemon starts in sandbox, receives commands via Unix socket, spawns Claude Code, captures streaming output + session_id, POSTs to `/api/daemon-event`.

### E03 — API Execution Services (SPR-02)

Wire sandbox + daemon to the API. Daemon event endpoint (POST /api/daemon-event), sandbox manager service, thread queue processor with concurrency limits.

**Files:** `apps/api/src/routes/daemon-event.ts`, `apps/api/src/services/{sandbox-manager,queue,execution}.ts`

**Done when:** Creating a thread via API triggers sandbox boot → daemon start → agent execution → messages stream back.

---

## Phase 2: Realtime & Streaming

> **Status:** Not started | **Sprint:** SPR-03 | **Depends on:** Phase 1
> **Detail:** [`docs/project-management/phase-2-realtime-streaming/`](./project-management/phase-2-realtime-streaming/README.md)

**Goal:** Push live agent output and status updates to the browser via WebSocket.

### E04 — Realtime Package (SPR-03)

WebSocket server running inside Hono API via `hono/ws`. Channel manager with rooms: `thread:<id>`, `sandbox:<id>:<provider>`, `user:<id>`. Heartbeat, reconnection, idle cleanup.

**Files:** `packages/realtime/src/{index,types,channel-manager}.ts`, `packages/realtime/src/channels/{thread,sandbox,user}-channel.ts`, `packages/realtime/src/adapters/hono.ts`

### E05 — Frontend WebSocket Integration (SPR-03)

Upgrade `apps/web/src/lib/websocket.ts` with `createThreadConnection()` and `createSandboxConnection()`. Wire query invalidation in websocket-context. Live streaming of agent output in thread view.

**Done when:** Browser receives live thread updates without polling; agent output streams in real-time.

---

## Phase 3: GitHub Integration

> **Status:** Not started | **Sprints:** SPR-03, SPR-04 | **Parallel with Phase 2**
> **Detail:** [`docs/project-management/phase-3-github-integration/`](./project-management/phase-3-github-integration/README.md)

**Goal:** Clone repos into sandboxes, manage branches, commit, push, create PRs, handle webhooks.

### E06 — GitHub App & Auth (SPR-03)

GitHub App setup, installation token management, webhook handler (PR events, @fennec mentions), DB tables (github_pr, github_check_run).

### E07 — Git Operations & PR Automation (SPR-04)

Branch naming (`fennec/<slug>`), git checkpoint flow (diff → commit → push → PR), AI-generated commit messages and PR descriptions.

**Done when:** Thread completion auto-creates a draft PR; @fennec mentions in GitHub create threads.

---

## Phase 4: Session Continuity & Web Agent Interaction

> **Status:** Not started | **Sprints:** SPR-04, SPR-05 | **Depends on:** Phase 1 + 2
> **Design:** [`docs/plans/2026-02-14-session-sync-and-web-agent-interaction-design.md`](./plans/2026-02-14-session-sync-and-web-agent-interaction-design.md)
> **Detail:** [`docs/project-management/phase-4-session-continuity-web-interaction/`](./project-management/phase-4-session-continuity-web-interaction/README.md)

**Goal:** Enable multi-turn conversations with agents via the web, matching the Claude Code local experience.

### E08 — Session Continuity Model (SPR-04)

Track `sessionId` per thread. Daemon captures session_id from agent output, passes `--resume <sessionId>` on follow-ups. Thread status machine gains `awaiting_input` state. Message queuing during agent turns.

**DB changes:** Thread table gets `sessionId`, `sandboxId`, `sandboxProvider`, `lockedBy`, `lockType`, `lockedAt`. New `sessionSync` table. ThreadMessage gets `source` and `agentSessionId`.

### E09 — Web-Based Conversational Agent Chat (SPR-04, SPR-05)

Chat panel component with streaming agent output, tool call rendering, follow-up messaging. Message dispatch endpoint. Stop & redirect agent.

**Thread status flow:** `working → awaiting_input → working → ... → complete`

### E10 — Sandbox Terminal (SPR-05)

xterm.js terminal panel in browser. PTY proxy via sandbox provider SDK (WebSocket channel `sandbox:<id>:<provider>`). Sandbox keepalive on activity.

**Done when:** Users can chat with agents AND access sandbox terminal in the same view.

---

## Phase 5: CLI & Local Session Sync

> **Status:** Not started | **Sprints:** SPR-05, SPR-06 | **Depends on:** Phase 1 + 4
> **Design:** [`docs/plans/2026-02-14-session-sync-and-web-agent-interaction-design.md`](./plans/2026-02-14-session-sync-and-web-agent-interaction-design.md)
> **Detail:** [`docs/project-management/phase-5-cli-local-session-sync/`](./project-management/phase-5-cli-local-session-sync/README.md)

**Goal:** Pull cloud sessions to local, work with native Claude Code CLI, push changes back.

### E11 — CLI Core Infrastructure (SPR-05)

Auth (`fennec auth login`), core commands (`fennec thread create/list/show`, `fennec task list`, `fennec status`), ORPC API contract.

### E12 — Session Sync (SPR-06)

Session lock API. `fennec session pull` (clone branch + download transcript + acquire lock → user runs `claude --resume`). `fennec session push` (git push + transcript sync + release lock). Status and end commands.

**Done when:** Users can pull a cloud session, work locally with native Claude Code, and push everything back.

---

## Phase 6: Multi-Agent & Environment Management

> **Status:** Not started | **Sprints:** SPR-06, SPR-07 | **Depends on:** Phase 1
> **Detail:** [`docs/project-management/phase-6-multi-agent-environment/`](./project-management/phase-6-multi-agent-environment/README.md)

**Goal:** Support multiple AI agent providers and per-repo environment configuration.

### E13 — Multi-Agent Support (SPR-06)

Agent adapter framework. Adapters for Gemini, Codex, Amp, OpenCode. Agent selection UI per thread.

### E14 — Environment & Credential Management (SPR-07)

Per-repo encrypted environment variables. Agent credential management (API keys, OAuth). MCP server configuration. Setup script management.

**Done when:** Users can select any supported agent per thread; env vars are encrypted and injected into sandboxes.

---

## Phase 7: Frontend Completion

> **Status:** Not started | **Sprints:** SPR-07, SPR-08 | **Depends on:** Phase 2 + 3
> **Detail:** [`docs/project-management/phase-7-frontend-completion/`](./project-management/phase-7-frontend-completion/README.md)

**Goal:** Remove all mock data, redesign thread view, add command bar.

### E15 — Mock-to-Real API Migration (SPR-07)

Remove `USE_REAL_API` conditionals. Delete mock store. Wire remaining hooks to real endpoints.

### E16 — Thread View Redesign (SPR-08)

Split panel layout (chat + terminal). Thread header with status/controls. Message list polish (tool calls, diffs, costs, timestamps).

### E17 — Command Bar (SPR-08)

⌘K command palette. Entity search, quick actions, navigation, fuzzy matching, recent history.

**Done when:** No mock data remains; thread view is production-grade; ⌘K provides fast navigation.

---

## Phase 8: Intelligence & Automation

> **Status:** Not started | **Sprints:** SPR-09, SPR-10 | **Depends on:** Phases 1-4 stable
> **Detail:** [`docs/project-management/phase-8-intelligence-automation/`](./project-management/phase-8-intelligence-automation/README.md)

**Goal:** Cost intelligence, brain agent for mission decomposition, visual flow builder.

### E18 — Cost Intelligence (SPR-09)

Per-thread/task/workspace cost tracking. Cost dashboard with time-series charts. Budget controls with warnings and auto-downgrade.

### E19 — Brain Agent (SPR-09)

Mission decomposition pipeline: user describes mission → brain agent generates TaskProposals → user approves → tasks execute in parallel. Brain reviews output.

### E20 — Flow Builder & Automations (SPR-10)

Automation CRUD (cron, PR events, GitHub mentions). ReactFlow visual editor. Multi-step pipeline execution engine with approval gates.

**Done when:** Costs are tracked and budgeted; brain agent decomposes missions; flows execute multi-step pipelines.

---

## Phase 9: Production Readiness

> **Status:** Not started | **Sprints:** SPR-10, SPR-11 | **Depends on:** All above
> **Detail:** [`docs/project-management/phase-9-production-readiness/`](./project-management/phase-9-production-readiness/README.md)

**Goal:** Billing, observability, documentation — everything needed for launch.

### E21 — Billing & Subscriptions (SPR-10)

Stripe integration via Better Auth plugin. Subscription tiers (Free/Pro/Team). Credit system with top-up and auto-reload. Usage metering.

### E22 — Observability & Monitoring (SPR-11)

Structured logging (pino), error tracking (Sentry), health checks, metrics dashboard, alerting.

### E23 — Documentation & Onboarding (SPR-11)

User documentation (getting started, workflows, CLI, agents, environments). First-time onboarding wizard.

**Done when:** Users can pay, system health is monitored, new users can self-onboard.

---

## Epic Summary

| ID  | Epic                    | Phase | Priority | Sprint    | Stories |
| --- | ----------------------- | ----- | -------- | --------- | ------- |
| E01 | Sandbox Package         | 1     | HIGH     | SPR-01    | 4       |
| E02 | Daemon Package          | 1     | HIGH     | SPR-01-02 | 4       |
| E03 | Execution Services      | 1     | HIGH     | SPR-02    | 4       |
| E04 | Realtime Package        | 2     | HIGH     | SPR-03    | 4       |
| E05 | Frontend WebSocket      | 2     | HIGH     | SPR-03    | 2       |
| E06 | GitHub App & Auth       | 3     | HIGH     | SPR-03    | 2       |
| E07 | Git Ops & PR Automation | 3     | MEDIUM   | SPR-04    | 3       |
| E08 | Session Continuity      | 4     | HIGH     | SPR-04    | 3       |
| E09 | Web Agent Chat          | 4     | HIGH     | SPR-04-05 | 4       |
| E10 | Sandbox Terminal        | 4     | MEDIUM   | SPR-05    | 3       |
| E11 | CLI Core                | 5     | MEDIUM   | SPR-05    | 3       |
| E12 | Session Sync            | 5     | HIGH     | SPR-06    | 5       |
| E13 | Multi-Agent Support     | 6     | MEDIUM   | SPR-06    | 4       |
| E14 | Environment Management  | 6     | MEDIUM   | SPR-07    | 4       |
| E15 | Mock-to-Real Migration  | 7     | MEDIUM   | SPR-07    | 3       |
| E16 | Thread View Redesign    | 7     | HIGH     | SPR-08    | 3       |
| E17 | Command Bar             | 7     | MEDIUM   | SPR-08    | 2       |
| E18 | Cost Intelligence       | 8     | MEDIUM   | SPR-09    | 3       |
| E19 | Brain Agent             | 8     | MEDIUM   | SPR-09    | 3       |
| E20 | Flow Builder            | 8     | LOW      | SPR-10    | 3       |
| E21 | Billing                 | 9     | LOW      | SPR-10    | 3       |
| E22 | Observability           | 9     | LOW      | SPR-11    | 2       |
| E23 | Documentation           | 9     | LOW      | SPR-11    | 2       |

**Totals: 9 phases, 23 epics, ~73 stories, 11 sprints, 22 weeks**

---

## Quick Reference

### Key Commands

```bash
pnpm dev                    # Start all services (web :3000, api :8889)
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
apps/web/src/api/mock/                   # Mock data (to be removed in Phase 7)
apps/web/src/lib/                        # Utilities, clients
apps/web/src/contexts/                   # React context providers
apps/web/src/components/                 # UI components

# Shared packages
packages/types/src/                      # Shared TypeScript types
packages/db/src/schema/                  # Drizzle schema files
packages/auth/src/                       # Better Auth config
packages/sandbox/src/                    # Sandbox providers (stub → Phase 1)
packages/daemon/src/                     # Daemon (stub → Phase 1)
packages/realtime/src/                   # Real-time (stub → Phase 2)
packages/utils/src/                      # Shared utilities (stub → Phase 6)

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
draft → queued → booting → working → awaiting_input → working → ... → complete/failed
                                          │                ▲
                                          │                │
                                     agent finishes    user sends
                                     its turn          follow-up
                                          │
                                          └──→ locked (local CLI session)
```

### Environment Variables

```
DATABASE_URL=postgresql://...
BETTER_AUTH_SECRET=...
BETTER_AUTH_URL=http://localhost:3000
GITHUB_CLIENT_ID=...                    # OAuth (existing)
GITHUB_CLIENT_SECRET=...                # OAuth (existing)
E2B_API_KEY=...                          # Phase 1
GITHUB_APP_ID=...                        # Phase 3
GITHUB_APP_PRIVATE_KEY=...               # Phase 3
GITHUB_APP_WEBHOOK_SECRET=...            # Phase 3
ENCRYPTION_MASTER_KEY=...                # Phase 6
STRIPE_SECRET_KEY=...                    # Phase 9
STRIPE_WEBHOOK_SECRET=...                # Phase 9
SENTRY_DSN=...                           # Phase 9
```
