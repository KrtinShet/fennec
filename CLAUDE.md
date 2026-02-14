# Fennec v2

## Project Overview

Fennec v2 is an AI-native development operating system. It collapses the entire software delivery lifecycle — from conversation to requirements to task execution to deployment — into a single, continuous flow. Threads are the universal entry point where conversations become structured work executed by autonomous agents.

Rebuilding from the terragon-labs reference codebase at `/Users/krtinshet/Development/terragon-labs`.

## Tech Stack

- **Monorepo**: pnpm workspaces + Turborepo
- **Frontend**: Next.js 16, React 19, Tailwind CSS v4, Radix UI / shadcn
- **State Management**: TanStack React Query (hooks in `apps/web/src/api/`)
- **Auth**: Better Auth (email/password + GitHub OAuth)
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
│   ├── web/          — Next.js frontend (main UI)
│   │   └── src/
│   │       ├── api/           — TanStack Query data hooks (domain-driven)
│   │       │   ├── auth.ts        — useSession, useSignIn, useSignUp, useSignOut, etc.
│   │       │   ├── workspace.ts   — useGetWorkspaces
│   │       │   ├── project.ts     — useGetProjects, useCreateProject
│   │       │   ├── thread.ts      — useGetThreads, useGetMessages, useSendMessage
│   │       │   ├── task.ts        — useGetTasks, useCreateTask, useUpdateTask
│   │       │   ├── sprint.ts      — useGetSprints, useCreateSprint
│   │       │   ├── activity.ts    — useGetActivity
│   │       │   ├── cost.ts        — useGetCosts
│   │       │   ├── flow.ts        — useGetFlows, useGetFlowRuns, useGetFlowApprovals
│   │       │   ├── dashboard.ts   — useGetDashboard
│   │       │   └── mock/          — In-memory mock store & data
│   │       ├── lib/           — Pure utilities, configs, server-only code
│   │       │   ├── utils.ts       — cn() (clsx + twMerge)
│   │       │   ├── cache.ts       — In-memory cache with TTL & dedup
│   │       │   ├── client.ts      — API client with retry & backoff
│   │       │   ├── websocket.ts   — WebSocket client with reconnection
│   │       │   ├── fetcher.ts     — apiFetch utility
│   │       │   ├── query-client.ts — React Query client config
│   │       │   ├── auth-instance.ts — Server-side Better Auth instance
│   │       │   └── auth-server.ts — getSession(), requireSession()
│   │       ├── contexts/      — React context providers
│   │       │   ├── query-provider.tsx
│   │       │   ├── workspace-context.tsx
│   │       │   ├── project-context.tsx
│   │       │   ├── sidebar-context.tsx
│   │       │   ├── notification-context.tsx
│   │       │   └── websocket-context.tsx
│   │       ├── hooks/         — Generic UI hooks (non-data)
│   │       ├── components/    — React components
│   │       ├── types/         — App-level TypeScript types
│   │       └── __tests__/     — Vitest unit & hook tests
│   ├── api/          — Backend API server
│   ├── cli/          — CLI tool (Commander + Ink)
│   └── daemon/       — Background agent execution daemon
├── packages/
│   ├── auth/         — Better Auth config + client export
│   ├── db/           — Drizzle ORM schema & queries
│   ├── realtime/     — WebSocket / realtime utilities
│   ├── sandbox/      — Sandboxed agent execution
│   ├── types/        — Shared TypeScript types
│   └── utils/        — Shared utility functions
├── e2e/              — Playwright E2E tests
├── containers/
│   └── base/         — Base Docker container for sandboxed execution
├── docs/
│   └── system-design/ — Architecture & system design docs
├── docker-compose.yml — Local PostgreSQL
├── playwright.config.ts
├── turbo.json
├── pnpm-workspace.yaml
└── tsconfig.json
```

## Conventions

- Use `@fennec/*` package naming
- Exports via `src/index.ts` in each package
- Strict TypeScript (`strict: true`)
- Prettier for formatting (runs via lint-staged on commit)
- ESLint with `argsIgnorePattern: "^_"` for unused vars
- Path aliases: `@/*` for app-local imports
- Dark-first design, Fennec Orange (`#FF6B2B`) accent

### Code Organization (apps/web)

- **`api/`** — Data-fetching hooks only. One file per domain (workspace, project, thread, etc.). Each hook returns `{ resource, resourceLoading, resourceError, resourceEmpty }` pattern via useMemo.
- **`lib/`** — Pure utilities, configs, server-only code. Never import React here (except query-client.ts).
- **`contexts/`** — React context providers (QueryProvider, WorkspaceProvider, etc.).
- **`hooks/`** — Generic UI hooks (not data-fetching). E.g., use-live-task-stream, use-realtime-events.
- **`components/`** — React components organized by feature.
- **Do NOT** put `cn()` or other non-data utilities in `api/`. Keep them in `lib/`.

## Key Commands

```bash
pnpm dev           # Start all services
pnpm build         # Build all packages and apps
pnpm lint          # Lint all
pnpm lint:fix      # Lint + auto-fix all
pnpm typecheck     # Type check all
pnpm test          # Run Vitest unit tests (via turbo)
pnpm test:e2e      # Run Playwright E2E tests
```

## Auth Setup

- Better Auth with email/password + GitHub OAuth
- Auth instance: `packages/auth/src/index.ts` (server), `packages/auth/src/client.ts` (client)
- Middleware at `apps/web/src/middleware.ts` checks `better-auth.session_token` cookie
- Public paths: `/login`, `/signup`, `/api/auth`
- Env vars needed: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`

## Testing

- **Vitest** for unit tests and React hook tests (apps/web/src/**tests**/)
  - Config: `apps/web/vitest.config.ts` (jsdom, @vitejs/plugin-react, `@/` alias)
  - Setup: `__tests__/setup.ts` (jest-dom matchers, cleanup)
  - Shared wrapper: `__tests__/utils/wrapper.tsx` (QueryClientProvider for hook tests)
  - 8 test files, 51 tests covering: cache, utils, websocket, apiClient, mock store, middleware, thread hooks, task hooks
- **Playwright** for E2E tests (e2e/)
  - Config: `playwright.config.ts` (webServer → pnpm dev, baseURL localhost:3000)
  - 5 tests covering: auth redirects, login/signup rendering, navigation links

## Architecture Notes

- **Threads** are the universal entry point (conversation → task proposals → execution)
- **Workspaces** provide client/product isolation (scoped projects, threads, tasks, costs, settings)
- **Tasks** execute in cloud sandboxes via the daemon
- **Sprints** are optional time-boxed groupings of tasks
- Real-time updates stream via WebSocket
- Brain agent decomposes missions; worker agents execute tasks in parallel
- Currently using **mock data** (in-memory store at `api/mock/store.ts`) — no real backend yet

## Working with This Codebase

- Reference terragon at `/Users/krtinshet/Development/terragon-labs` for patterns
- Reference Minima MUI at `/Users/krtinshet/Development/Minima MUI React Kit/next-ts/src/api` for hook patterns
- PRD is at `apps/web/PRD.md`
- System design docs are at `docs/system-design/`
- Docker compose: `docker compose up -d` for local PostgreSQL

# NOTES - YOU ARE ALWAYS SUPPOSED TO FOLLOW THESE RULES

- ALWAYS USE AGENT TEAMS WHERE EVER POSSIBLE TO PARALLELIZE WORK
- ALWAYS USE AGENT TEAMS WHERE EVER POSSIBLE TO PARALLELIZE WORK
- ALWAYS USE AGENT TEAMS WHERE EVER POSSIBLE TO PARALLELIZE WORK
- ALWAYS USE AGENT TEAMS WHERE EVER POSSIBLE TO PARALLELIZE WORK
- DO NOT INCLUDE CLAUDE SIGNATURE co-authored by in commit messages and PR desc
- DO NOT INCLUDE CLAUDE SIGNATURE co-authored by in commit messages and PR desc
- DO NOT INCLUDE CLAUDE SIGNATURE co-authored by in commit messages and PR desc
- ALWAYS REFER TO EXISTING CODEBASE AND PATTERNS BEFORE WRITING NEW CODE, FOLLOW DRY
- ALWAYS REFER TO EXISTING CODEBASE AND PATTERNS BEFORE WRITING NEW CODE, FOLLOW DRY
- ALWAYS REFER TO EXISTING CODEBASE AND PATTERNS BEFORE WRITING NEW CODE, FOLLOW DRY
