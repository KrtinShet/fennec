# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Fennec v2 is an AI-native development operating system. It collapses the entire software delivery lifecycle — from conversation to requirements to task execution to deployment — into a single, continuous flow. Threads are the universal entry point where conversations become structured work executed by autonomous agents.

Rebuilding from the terragon-labs reference codebase at `/Users/krtinshet/Development/terragon-labs`.

## Tech Stack

- **Monorepo**: pnpm workspaces + Turborepo
- **Frontend**: Next.js 16, React 19, Tailwind CSS v4, Radix UI / shadcn
- **State Management**: TanStack React Query (hooks in `apps/web/src/api/`)
- **Auth**: Better Auth (email/password + GitHub OAuth)
- **Backend**: Hono.js (API server on port 3001)
- **Database**: PostgreSQL + Drizzle ORM
- **Realtime**: WebSocket (custom client at `apps/web/src/lib/websocket.ts`)
- **Agent execution**: Sandboxed (E2B / Daytona / Docker)
- **CLI**: Commander + Ink
- **Testing**: Vitest (unit/hooks) + Playwright (E2E)
- **Language**: TypeScript throughout

## Project Structure

```
fennec-v2/
├── apps/
│   ├── web/          — Next.js frontend (port 3000)
│   │   └── src/
│   │       ├── api/           — TanStack Query data hooks (domain-driven)
│   │       ├── lib/           — Pure utilities, configs, server-only code
│   │       ├── contexts/      — React context providers
│   │       ├── hooks/         — Generic UI hooks (non-data)
│   │       ├── components/    — React components
│   │       ├── types/         — App-level TypeScript types
│   │       └── __tests__/     — Vitest unit & hook tests
│   ├── api/          — Hono.js backend API server (port 3001)
│   │   └── src/
│   │       ├── routes/        — Route handlers
│   │       ├── services/      — Business logic
│   │       │   └── types.ts   — Service-level type definitions
│   │       ├── middleware/     — Auth, error handling
│   │       └── lib/           — DB connection, errors, utils
│   └── cli/          — CLI tool (Commander + Ink)
├── packages/
│   ├── auth/         — Better Auth config + client export
│   ├── db/           — Drizzle ORM schema & queries
│   ├── daemon/       — Agent process manager (spawns Claude CLI, streams output, message delivery)
│   ├── realtime/     — WebSocket / realtime utilities
│   ├── sandbox/      — Sandbox provider abstraction (Docker, E2B, Mock, Daytona)
│   ├── types/        — Shared TypeScript types
│   └── utils/        — Shared utility functions
├── e2e/              — Playwright E2E tests
├── containers/
│   └── base/         — Base Docker container for sandboxed execution
├── docs/
│   ├── system-design/       — Architecture & system design docs
│   └── project-management/  — Phase plans, epics, stories, tasks
├── docker-compose.yml — PostgreSQL (5434), Redis (6381), sandbox container
├── turbo.json
├── pnpm-workspace.yaml
└── tsconfig.json
```

## Conventions

- **Git commits**: Do NOT include `Co-Authored-By` lines in commit messages. Commit in bite-size chunks — one commit per epic, feature, or logical unit of work. Never accumulate 100+ file changes into a single commit. When using agent teams, commit each agent's completed work before moving on.
- Use `@fennec/*` package naming
- Exports via `src/index.ts` in each package
- Strict TypeScript (`strict: true`)
- Prettier for formatting (runs via lint-staged on commit)
- ESLint with `argsIgnorePattern: "^_"` for unused vars
- Path aliases: `@/*` for app-local imports
- Dark-first design, Fennec Orange (`#FF6B2B`) accent
- Types/interfaces go in dedicated `*.types.ts` or `types.ts` files, not in implementation files

### Code Organization (apps/web)

- **`api/`** — Data-fetching hooks only. One file per domain (workspace, project, thread, etc.). Each hook returns `{ resource, resourceLoading, resourceError, resourceEmpty }` pattern via useMemo.
- **`lib/`** — Pure utilities, configs, server-only code. Never import React here (except query-client.ts).
- **`contexts/`** — React context providers (QueryProvider, WorkspaceProvider, etc.).
- **`hooks/`** — Generic UI hooks (not data-fetching). E.g., use-live-task-stream, use-realtime-events.
- **`components/`** — React components organized by feature.
- **Do NOT** put `cn()` or other non-data utilities in `api/`. Keep them in `lib/`.

### Code Organization (apps/api)

- **`routes/`** — Hono route handlers. Thin controllers that validate input and delegate to services.
- **`services/`** — Business logic functions. Pure functions with `db` injection for testability.
- **`services/types.ts`** — All service-level interfaces and types.
- **`middleware/`** — Auth middleware (`authMiddleware`), error handler (`handleError`).
- **Route mounting order matters**: routes needing non-session auth (e.g., daemon token) mount BEFORE `authMiddleware`.

### Code Organization (packages)

- Types in dedicated `*.types.ts` files, not mixed into implementation files
- Each package exports via `src/index.ts`; some packages have multiple export paths (e.g., `@fennec/daemon`, `@fennec/daemon/shared`, `@fennec/daemon/runtime`)
- Packages that need standalone deployment (like daemon) use esbuild to bundle to a single `.mjs` file

## Key Commands

```bash
# ─── Development ─────────────────────────────────────────────
docker compose up -d           # Start PostgreSQL + Redis
pnpm db:push                   # Push schema changes to DB
pnpm dev                       # Start all services (web :3000, api :3001)

# ─── Build & Verify ─────────────────────────────────────────
pnpm build                     # Build all packages and apps
pnpm lint                      # Lint all
pnpm lint:fix                  # Lint + auto-fix all
pnpm typecheck                 # Type check all
pnpm format                    # Format with Prettier

# ─── Testing ─────────────────────────────────────────────────
pnpm test                      # Run all Vitest unit tests (via turbo)
pnpm test:e2e                  # Run Playwright E2E tests

# Run tests for a single package:
pnpm --filter <package-name> test

# Run a single test file:
pnpm --filter <package-name> exec vitest run src/__tests__/<file>.test.ts

# ─── Database ─────────────────────────────────────────────────
pnpm db:push                   # Push schema to DB (no migration files)
pnpm db:generate               # Generate migration files
pnpm db:migrate                # Run migrations
pnpm db:studio                 # Open Drizzle Studio GUI
```

## Local Ports & Services

| Service    | Port | URL                         |
| ---------- | ---- | --------------------------- |
| Web (Next) | 3000 | http://localhost:3000       |
| API (Hono) | 3001 | http://localhost:3001/api   |
| PostgreSQL | 5434 | postgresql://localhost:5434 |
| Redis      | 6381 | redis://localhost:6381      |

## Auth Setup

- Better Auth with email/password + GitHub OAuth
- Auth instance: `packages/auth/src/index.ts` (server), `packages/auth/src/client.ts` (client)
- Middleware at `apps/web/src/middleware.ts` checks `better-auth.session_token` cookie
- Public paths: `/login`, `/signup`, `/api/auth`
- Env vars needed: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`

## Testing & Verification

After implementing features or fixing bugs, always verify:

1. **Run type-check**: `pnpm typecheck` — must pass cleanly.
2. **Run tests**: `pnpm test` — all tests must pass.
3. **Test API endpoints with curl**:

   ```bash
   # Health check
   curl http://localhost:3001/api/health

   # Better Auth status
   curl http://localhost:3001/api/auth/ok

   # Sign up
   curl -X POST http://localhost:3001/api/auth/sign-up/email \
     -H "Content-Type: application/json" \
     -d '{"name":"Test User","email":"test@example.com","password":"password123"}'

   # Sign in
   curl -X POST http://localhost:3001/api/auth/sign-in/email \
     -H "Content-Type: application/json" \
     -d '{"email":"test@example.com","password":"password123"}'

   # Get session (with cookie from sign-in response)
   curl http://localhost:3001/api/auth/get-session \
     -H "Cookie: better-auth.session_token=<token>"
   ```

4. **Test via frontend proxy** — same endpoints through `http://localhost:3000/api/*` should also work (Next.js rewrites to :3001).

### API Route Auth Patterns

| Route Pattern             | Auth Mechanism | Notes                         |
| ------------------------- | -------------- | ----------------------------- |
| `GET /api/health`         | None (public)  | Health check                  |
| `/api/auth/**`            | None (public)  | Better Auth endpoints         |
| `POST /api/daemon-event`  | X-Daemon-Token | Mounted before authMiddleware |
| All other `/api/*` routes | Session cookie | Protected by authMiddleware   |

## Architecture Notes

- **Threads** are the universal entry point (conversation → task proposals → execution)
- **Workspaces** provide client/product isolation (scoped projects, threads, tasks, costs, settings)
- **Tasks** execute in cloud sandboxes via the daemon
- **Sprints** are optional time-boxed groupings of tasks
- Real-time updates stream via WebSocket
- Two execution paths: turn-based (conversational) and task-based (queue with dependency cascade)

### Execution Pipeline

```
User message → threadTurn (pending) → TurnProcessor → Sandbox (Docker/E2B) → Daemon → Claude CLI → POST /api/daemon-event → Thread messages → WebSocket broadcast
```

- **`@fennec/sandbox`** — Provider abstraction over Docker (local), E2B (production), Mock (test). Handles provisioning, setup (git clone, env), lifecycle (hibernate, extend, cleanup).
- **`@fennec/daemon`** — Spawns Claude Code CLI processes with `--output-format stream-json`. Buffers messages, groups by threadChatId, delivers to API with retry/backoff. Bundles to single `.mjs` for sandbox deployment.
- **API services** — `daemon-event` ingests agent messages. `sandbox-manager` manages sandbox state per thread. `queue` processor with per-workspace concurrency, rate limiting, dead letter queue.

## Self-Hosting Roadmap

Fennec is being bootstrapped to develop itself. **Read `docs/SELF-HOSTING-ROADMAP.md` at the start of every session** to understand:

- Current stage (1: Fix, 2: Dogfood, 3: Self-host)
- What's been done and what's next
- Gate criteria for advancing to the next stage
- How to execute (agent teams, parallel tracks, sprint plans)

The active work is **Phase 11: Codebase Hardening** — see `docs/project-management/phase-11-codebase-hardening/README.md` for the full plan with 7 epics, 23 stories, and ~109 tasks.

## Working with This Codebase

- Reference terragon at `/Users/krtinshet/Development/terragon-labs` for patterns
- Reference Minima MUI at `/Users/krtinshet/Development/Minima MUI React Kit/next-ts/src/api` for hook patterns
- PRD is at `apps/web/PRD.md`
- System design docs are at `docs/system-design/`
- Docker compose: `docker compose up -d` for local PostgreSQL + Redis

## Agent Teams & Parallelization

Use agent teams to maximize throughput. The monorepo structure naturally supports parallel work since `apps/web`, `apps/api`, and `packages/*` are independent codebases.

### When to Spawn Teams

- **Feature spanning multiple packages** — Spawn separate teammates for web, api, and package work. Example: adding a new entity needs a Drizzle schema (`packages/db`), shared types (`packages/types`), API route + service (`apps/api`), and UI hook + component (`apps/web`).
- **Multi-file implementation within one app** — Spawn teammates for independent files (e.g., one agent for the route, another for the service, another for tests).
- **Research + implementation** — Spawn an Explore agent to research the codebase while another agent plans or implements.
- **Build/lint/type-check verification** — Run `pnpm build`, `pnpm lint`, and `pnpm typecheck` as parallel background Bash tasks since Turbo handles their dependency ordering internally.

### Team Structure Patterns

**Full-stack feature:**

```
Lead (coordinator)
├── db-agent      → schema in packages/db/src/schema/, types in packages/types/
├── api-agent     → route in apps/api/src/routes/, service in apps/api/src/services/
└── web-agent     → hook in apps/web/src/api/, component in apps/web/src/components/
```

Dependency order: db-agent completes first (or at least the schema + types), then api-agent and web-agent run in parallel.

**Cross-package feature:**

```
Lead (coordinator)
├── pkg-agent-1   → packages/<pkg-a>/ (independent package work)
├── pkg-agent-2   → packages/<pkg-b>/ (independent package work)
└── api-agent     → apps/api/src/routes/ + services/ (wiring, blocked by pkg agents)
```

Independent package agents run in parallel, app-level agents start after package work completes.

**Refactoring across packages:**

```
Lead (coordinator)
├── agent-web     → refactor in apps/web/
├── agent-api     → refactor in apps/api/
└── agent-pkg     → refactor in packages/* (runs first if changing exports)
```

### Task Dependencies to Respect

- `packages/*` must build before `apps/*` can build — Turbo handles this via `"dependsOn": ["^build"]`. If a teammate changes package exports, the package must be rebuilt before other agents can verify.
- API route files depend on their corresponding service files — service work should complete before route work.
- Web hooks consuming API data depend on the API contract — shared types should be finalized first.

### Parallelization Rules

1. **Always parallelize independent file edits** — Two agents editing different files in different directories can work simultaneously.
2. **Never parallelize edits to the same file** — Only one agent should modify a given file at a time.
3. **Parallelize verification** — After implementation, run build, lint, and type-check as parallel background tasks:
   ```bash
   # These can all run in parallel (Turbo resolves internal ordering)
   pnpm build &
   pnpm lint &
   pnpm typecheck &
   ```
4. **Prefer haiku model for simple tasks** — Use `model: "haiku"` for straightforward file edits, type additions, or simple route scaffolding to save cost and reduce latency.
5. **Use background agents for research** — When you need to explore the codebase while implementing, spawn Explore agents with `run_in_background: true`.

## Project Management

Project plans live in `docs/project-management/`. When completing tasks:

1. **After finishing any task**, update the corresponding `tasks.md` file — check off completed items (`- [ ]` to `- [x]`).
2. **After finishing a story**, update the story's status to "Done" in **ALL** locations where it appears:
   - The story's own README (if it has a status field)
   - The epic-level `stories/README.md` index table
   - The epic README's story table
3. **After finishing all stories in an epic**, update the epic's status to "Done" in **ALL** locations:
   - The epic's own README
   - The phase-level `epics/README.md` index table
4. **After finishing all epics in a phase**, update:
   - The phase-level `sprints/README.md` sprint statuses to "Done"
   - The phase README success criteria checkboxes
   - The top-level `docs/project-management/README.md` phase status to "Done"
5. **Agents and teammates** must update project management docs as part of task completion — never leave checkboxes unchecked or status tables saying "Not Started" for delivered work. Use `grep -r "Not Started" docs/project-management/<phase-dir>/` to catch any missed statuses.
