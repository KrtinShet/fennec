# Fennec-v2 Implementation Plan

> Phased plan for building fennec-v2, based on reverse-engineering of terragon-oss.

---

## 🔥 Current Sprint

| #   | Task                                        | Status         |
| --- | ------------------------------------------- | -------------- |
| 1   | Set up auth with Better Auth (GitHub OAuth) | 🟡 In Progress |
| 2   | Set up the database (Drizzle + PostgreSQL)  | 🟡 In Progress |
| 3   | Run the project in dev successfully         | 🟡 In Progress |

> These are the immediate priorities. Everything else is sequenced after these are done.

---

## Guiding Principles

1. **Lift proven patterns** from terragon — don't reinvent what works
2. **Simplify** — strip billing, waitlist, Slack, admin panel initially
3. **Ship incrementally** — each phase produces a working system
4. **Same tech stack** — Next.js, Drizzle, PartyKit, Better Auth (unless there's a strong reason to change)

---

## Phase 1: Foundation (Week 1-2) ← **CURRENT FOCUS**

### 1.0 Immediate Priorities (Current Sprint)

#### 1.0.1 Auth — Better Auth + GitHub OAuth 🟡

- [ ] Set up Better Auth with GitHub OAuth
- [ ] Bearer token + API key plugins
- [ ] Token encryption for OAuth tokens
- [ ] Session management (60-day sessions)
- [ ] **Skip for now:** magic link, Stripe, admin plugin

**Key files to lift:**

- `apps/www/src/lib/auth.ts` → simplify
- `packages/utils/src/encryption.ts` → lift directly

#### 1.0.2 Database — Drizzle + PostgreSQL 🟡

- [ ] Set up Drizzle + PostgreSQL (Neon or local)
- [ ] Core tables: `user`, `session`, `account`, `verification`
- [ ] Thread tables: `thread`, `thread_chat`, `thread_visibility`
- [ ] Settings: `user_settings`, `user_flags`, `environment`
- [ ] Agent credentials: `agent_provider_credentials`
- [ ] Feature flags: `feature_flags`, `user_feature_flags`
- [ ] **Skip for now:** subscription, waitlist, onboarding, slack, usage_events, user_credits, automations, feedback, access_codes

**Key files to adapt:**

- `packages/shared/src/db/schema.ts` → simplify
- `packages/shared/src/db/types.ts` → adapt types

#### 1.0.3 Dev Environment — Run Successfully 🟡

- [ ] TypeScript config (base tsconfig)
- [ ] ESLint + Prettier config
- [ ] Package structure mirroring terragon
- [ ] Env validation per app/package
- [ ] Shared constants
- [ ] `pnpm dev` runs all apps without errors

**Key files to lift:**

- `packages/env/` → adapt for fennec

### 1.1 Monorepo Scaffold

- [x] pnpm workspace + Turborepo
- [x] Package structure (done in initial scaffold)

**Dependencies:** None — this is the foundation everything else builds on.

---

## Phase 2: Sandbox & Daemon (Week 2-3)

### 2.1 Sandbox Package

- [ ] Lift provider interface (`ISandboxProvider`, `ISandboxSession`)
- [ ] Implement E2B provider (or start with Docker for dev)
- [ ] Sandbox creation flow: provision → clone → setup → daemon install
- [ ] Git credential setup
- [ ] Setup script convention (`fennec-setup.sh`)
- [ ] Blobless clone with branch management

**Key files to lift:**

- `packages/sandbox/src/types.ts` → lift directly
- `packages/sandbox/src/provider.ts` → lift directly
- `packages/sandbox/src/sandbox.ts` → lift directly
- `packages/sandbox/src/setup.ts` → adapt (rename terragon → fennec)
- `packages/sandbox/src/daemon.ts` → lift directly
- `packages/sandbox/src/env.ts` → lift directly

### 2.2 Daemon Package

- [ ] Lift TerragonDaemon → FennecDaemon
- [ ] Unix socket IPC
- [ ] Agent process spawning (start with Claude Code only)
- [ ] Message buffering + HTTP POST to server
- [ ] Exponential backoff retry
- [ ] Idle watchdog (15-min timeout)
- [ ] Session continuity (resume/continue)

**Key files to lift:**

- `packages/daemon/src/daemon.ts` → rename, lift
- `packages/daemon/src/runtime.ts` → lift directly
- `packages/daemon/src/shared.ts` → adapt
- `packages/daemon/src/retry.ts` → lift directly
- `packages/daemon/src/claude.ts` → lift directly
- `packages/daemon/src/utils.ts` → lift directly

### 2.3 Agent Package

- [ ] Agent type definitions
- [ ] Start with Claude Code only
- [ ] Add Gemini/Codex/etc later

**Key files to lift:**

- `packages/agent/src/types.ts` → simplify initially

### 2.4 Bundled Package

- [ ] Bundle daemon + MCP server for sandbox deployment
- [ ] Build pipeline

**Dependencies:** Phase 1 (database, auth, env)

---

## Phase 3: Web App Core (Week 3-4)

### 3.1 Next.js App

- [ ] App Router setup
- [ ] Auth pages (login via GitHub)
- [ ] Basic layout with thread list
- [ ] Thread detail view with chat messages

### 3.2 Server Actions

**Core thread operations:**

- [ ] `newThread` — create thread + queue
- [ ] `getThreads` / `getThread` — list and detail
- [ ] `followUp` — send follow-up message
- [ ] `stopThread` — stop running agent
- [ ] `deleteThread` — delete thread
- [ ] `readThread` / `unreadThread` — read status

### 3.3 Daemon Event Handler

- [ ] `POST /api/daemon-event` route
- [ ] Message processing and DB updates
- [ ] Thread status transitions
- [ ] Broadcast updates

### 3.4 Queue Processing

- [ ] Thread queue processor
- [ ] Concurrency limits
- [ ] Sandbox creation → daemon start → agent spawn flow
- [ ] Status tracking (queued → booting → working → complete)

**Key files to adapt:**

- `apps/www/src/server-lib/process-queued-thread.ts`
- `apps/www/src/server-lib/handle-daemon-event.ts`
- `apps/www/src/server-lib/new-thread-internal.ts`

**Dependencies:** Phase 1 + Phase 2

---

## Phase 4: Real-Time & Terminal (Week 4-5)

### 4.1 PartyKit Broadcast

- [ ] Set up PartyKit project
- [ ] BroadcastServer for user-level events
- [ ] Auth validation (token-based)
- [ ] Server-side publish helper

**Key files to lift:**

- `apps/broadcast/src/server.ts` → lift directly
- `apps/broadcast/src/auth.ts` → adapt
- `packages/types/src/broadcast.ts` → lift directly
- `packages/shared/src/broadcast-server.ts` → adapt

### 4.2 Client WebSocket Integration

- [ ] WebSocket client in React
- [ ] Auto-reconnect logic
- [ ] Query invalidation on broadcast messages
- [ ] Optimistic UI updates

### 4.3 Sandbox Terminal (PTY)

- [ ] SandboxParty server
- [ ] Browser terminal component (xterm.js)
- [ ] PTY connection → sandbox
- [ ] Keepalive + timeout management

**Key files to lift:**

- `apps/broadcast/src/sandbox.ts` → lift directly

**Dependencies:** Phase 3 (web app must be functional)

---

## Phase 5: GitHub Integration (Week 5-6)

### 5.1 GitHub App

- [ ] GitHub App setup and configuration
- [ ] Installation token management
- [ ] Repository access via app tokens

### 5.2 Git Operations

- [ ] Branch creation with smart naming
- [ ] Git diff extraction
- [ ] Commit message generation (AI)
- [ ] Push to remote
- [ ] PR creation (auto-create draft PRs)

### 5.3 GitHub Webhooks

- [ ] PR event handling
- [ ] @mention detection → thread creation
- [ ] Check run management

**Key files to adapt:**

- `packages/shared/src/github-app.ts` → lift
- `apps/www/src/server-lib/checkpoint-thread.ts` → lift
- `apps/www/src/server-lib/generate-branch-name.ts` → lift
- `apps/www/src/server-lib/generate-commit-message.ts` → lift
- `apps/www/src/server-lib/generate-pr-content.ts` → lift

**Dependencies:** Phase 3 + Phase 4

---

## Phase 6: Multi-Agent & Settings (Week 6-7)

### 6.1 Multi-Agent Support

- [ ] Add Gemini agent handler
- [ ] Add Codex agent handler
- [ ] Agent selection in UI
- [ ] Per-agent credential management
- [ ] Agent config file generation per-provider

### 6.2 User Settings

- [ ] Settings page
- [ ] Repo environment configuration (env vars, setup script, MCP config)
- [ ] Custom system prompt
- [ ] Branch prefix, PR defaults
- [ ] Agent/model preferences

### 6.3 CLI

- [ ] ORPC contract
- [ ] CLI app (Ink)
- [ ] Thread create/list/detail from terminal
- [ ] Auth flow (API key or browser)

**Dependencies:** Phase 5

---

## Phase 7: Polish & Scale (Week 7+)

### 7.1 Billing (if needed)

- [ ] Stripe integration via Better Auth
- [ ] Subscription tiers
- [ ] Usage metering
- [ ] Credit system

### 7.2 Automations

- [ ] Cron-triggered threads
- [ ] PR-triggered threads
- [ ] Automation CRUD

### 7.3 Advanced Features

- [ ] Thread forking
- [ ] Multi-model racing
- [ ] Shared/public threads
- [ ] Session checkpoints (R2)
- [ ] Scheduled threads

---

## Component Dependency Graph

```
Phase 1 (Foundation)
  ├── Database & Schema
  ├── Auth (Better Auth + GitHub)
  └── Env config
        │
Phase 2 (Sandbox & Daemon)
  ├── Sandbox package (providers, setup)
  ├── Daemon package (IPC, agent spawning)
  └── Agent types
        │
Phase 3 (Web App Core)
  ├── Thread CRUD (server actions)
  ├── Queue processing
  ├── Daemon event handler
  └── Basic UI
        │
Phase 4 (Real-Time)
  ├── PartyKit broadcast
  ├── WebSocket client
  └── Terminal PTY
        │
Phase 5 (GitHub)
  ├── GitHub App
  ├── Git operations
  └── Webhooks
        │
Phase 6 (Multi-Agent & Settings)
  ├── Additional agents
  ├── Settings UI
  └── CLI
        │
Phase 7 (Scale)
  ├── Billing
  ├── Automations
  └── Advanced features
```

## What to Lift vs Rebuild

### Lift Directly (minimal changes)

- `packages/daemon/` — rename references only
- `packages/sandbox/src/types.ts` — interface definitions
- `packages/sandbox/src/provider.ts` — provider factory
- `packages/utils/src/encryption.ts` — crypto utilities
- `packages/utils/src/retry.ts` — retry logic
- `packages/daemon/src/retry.ts` — retry backoff
- `packages/types/src/broadcast.ts` — broadcast types
- `packages/types/src/sandbox.ts` — sandbox types
- `apps/broadcast/src/server.ts` — broadcast server

### Adapt (structural changes)

- `packages/shared/src/db/schema.ts` — strip billing/growth tables
- `apps/www/src/lib/auth.ts` — simplify plugins
- `packages/daemon/src/shared.ts` — rename, update types
- `packages/cli-api-contract/` — extend for fennec

### Rebuild

- Web UI — different design/branding
- Queue processing — may need different scaling approach
- Admin panel — if needed, build from scratch
