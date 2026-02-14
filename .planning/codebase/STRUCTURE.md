# Codebase Structure

**Analysis Date:** 2025-02-14

## Directory Layout

```
fennec-v2/
├── apps/
│   ├── web/              # Next.js 16 frontend (port 3000)
│   │   ├── src/
│   │   │   ├── app/           # Next.js App Router pages
│   │   │   ├── api/           # TanStack React Query data hooks (domain-driven)
│   │   │   ├── lib/           # Pure utilities, configs, auth, websocket
│   │   │   ├── contexts/      # React context providers
│   │   │   ├── hooks/         # Generic UI hooks (non-data)
│   │   │   ├── components/    # React components (feature-organized)
│   │   │   ├── types/         # App-level TypeScript types
│   │   │   ├── __tests__/     # Vitest unit and hook tests
│   │   │   └── middleware.ts  # Auth middleware (redirects to login)
│   │   └── public/       # Static assets (favicon, images)
│   ├── api/              # Hono.js REST API server (port 3001)
│   │   ├── src/
│   │   │   ├── index.ts        # App setup, middleware mounting, server startup
│   │   │   ├── routes/         # Domain route handlers (workspace, task, thread, etc.)
│   │   │   ├── services/       # Business logic (one service file per domain)
│   │   │   ├── middleware/     # Auth, error handling
│   │   │   ├── lib/            # DB connection, error classes, utils
│   │   │   └── __tests__/      # Vitest integration/unit tests
│   │   └── package.json
│   └── cli/              # Commander.js CLI tool
│       ├── src/
│       │   ├── commands/       # Command implementations
│       │   └── index.ts        # CLI entry point
│       └── package.json
├── packages/
│   ├── auth/             # Better Auth config and client exports
│   │   ├── src/
│   │   │   ├── index.ts        # Better Auth server config
│   │   │   └── client.ts       # Better Auth client for frontend
│   │   └── package.json
│   ├── db/               # Drizzle ORM schema and migrations
│   │   ├── src/
│   │   │   ├── index.ts        # Schema exports
│   │   │   ├── schema/         # Table definitions (workspace, task, thread, etc.)
│   │   │   └── migrations/     # Drizzle migrations
│   │   └── package.json
│   ├── types/            # Shared TypeScript interfaces and types
│   │   ├── src/
│   │   │   └── index.ts        # Exported type definitions
│   │   └── package.json
│   ├── utils/            # Shared utility functions
│   │   ├── src/
│   │   │   └── index.ts        # Utility function exports
│   │   └── package.json
│   ├── daemon/           # Agent process manager (spawns Claude CLI)
│   │   ├── src/
│   │   │   ├── daemon.ts       # Core daemon class
│   │   │   ├── runtime.ts      # Unix socket communication, process management
│   │   │   ├── claude.ts       # Claude CLI invocation
│   │   │   ├── delivery.ts     # Message delivery to API
│   │   │   ├── shared.ts       # Shared types and schemas
│   │   │   ├── logger.ts       # Structured logging
│   │   │   ├── index.ts        # Daemon startup entry point
│   │   │   └── __tests__/      # Unit tests
│   │   └── package.json
│   ├── sandbox/          # Sandbox provider abstraction
│   │   ├── src/
│   │   │   ├── provider.ts     # Provider interface
│   │   │   ├── sandbox.ts      # Sandbox lifecycle (launch, execute, cleanup)
│   │   │   ├── setup.ts        # Repository setup, env injection
│   │   │   ├── providers/      # Docker, E2B, Mock, Daytona implementations
│   │   │   ├── types.ts        # Sandbox types and interfaces
│   │   │   └── __tests__/      # Unit tests
│   │   └── package.json
│   └── realtime/         # WebSocket utilities (not fully implemented)
│       └── src/
│           └── index.ts
├── docs/
│   ├── project-management/  # Phase plans, epics, stories, tasks
│   ├── system-design/       # Architecture documentation
│   └── plans/               # Implementation plans
├── e2e/                  # Playwright E2E tests
├── containers/
│   └── base/             # Base Docker image for sandboxed execution
├── docker-compose.yml    # PostgreSQL (5434), Redis (6381)
├── turbo.json            # Turborepo config
├── pnpm-workspace.yaml   # pnpm workspaces config
├── tsconfig.json         # Root TypeScript config
└── CLAUDE.md             # Project guidance for Claude Code
```

## Directory Purposes

**apps/web/src/app:**

- Purpose: Next.js App Router pages, layouts, and routing structure
- Contains: `.tsx` page files organized by route segment, layout files, grouped routes like `(dashboard)` and `(auth)`
- Key files:
  - `layout.tsx` — Root layout with providers
  - `(dashboard)/layout.tsx` — Dashboard wrapper with sidebar
  - `(dashboard)/chat/[threadId]/page.tsx` — Thread chat interface
  - `(dashboard)/tasks/[taskId]/page.tsx` — Task detail view

**apps/web/src/api:**

- Purpose: Data fetching hooks using TanStack React Query
- Contains: One hook file per domain (workspace.ts, task.ts, thread.ts, flow.ts, etc.)
- Pattern: Each file exports `useGet*()`, `useCreate*()`, `useUpdate*()`, `useDelete*()` functions
- Returns: Memoized object with `{resource, resourceLoading, resourceError, resourceEmpty}` properties
- Key files: `workspace.ts`, `task.ts`, `thread.ts`, `project.ts`, `sprint.ts`, `flow.ts`

**apps/web/src/lib:**

- Purpose: Pure utilities, configs, server-only code, auth, websocket
- Contains: No React components; utilities safe to import in server components
- Key files:
  - `client.ts` — API client with retry logic, error handling, caching
  - `websocket.ts` — WebSocket connection manager for real-time updates
  - `auth-instance.ts` — Auth client initialization
  - `query-client.ts` — React Query client config
  - `cache.ts` — Response caching with TTL

**apps/web/src/contexts:**

- Purpose: React context providers for global state
- Contains: Provider components that wrap app with services
- Key files:
  - `query-provider.tsx` — QueryClientProvider
  - `theme-provider.tsx` — Theme context (dark/light mode)

**apps/web/src/hooks:**

- Purpose: Generic UI hooks (not data-fetching)
- Contains: Custom React hooks for UI behavior (modal state, form handling, etc.)
- Naming: Files like `use-*.ts`

**apps/web/src/components:**

- Purpose: React components organized by feature
- Contains: Feature-specific subdirectories matching domain entities
- Structure:
  - `ui/` — Atomic UI components (Button, Input, Modal, etc. from shadcn/radix)
  - `chat/` — Thread chat components
  - `tasks/` — Task management components
  - `flows/` — Flow builder components
  - `workspace/` — Workspace switcher and settings
  - `sidebar/` — Navigation sidebar
  - `terminal/` — Terminal/output viewer

**apps/api/src/routes:**

- Purpose: HTTP endpoint handlers
- Contains: One router file per domain entity
- Pattern: Hono router with GET/POST/PUT/DELETE endpoints, input validation, delegation to services
- Standard structure: Input → Service call → Response or error
- Key files: `workspace.ts`, `task.ts`, `thread.ts`, `project.ts`, `flow.ts`, `daemon-event.ts`, `thread-queue.ts`

**apps/api/src/services:**

- Purpose: Business logic and data access layer
- Contains: Pure async functions with dependency injection (DB parameter)
- Pattern: One service file per domain, functions accepting `{db, userId?, ...}` and returning typed data
- Throws: AppError subclasses (NotFoundError, ValidationError, ConflictError) instead of returning null/error tuples
- Key files: `workspace.ts`, `task.ts`, `thread.ts`, `project.ts`, `sandbox-manager.ts`, `queue.ts`, `daemon-event.ts`
- Special files:
  - `types.ts` — Service-level type definitions (not request/response types)
  - `queue.ts` — ThreadQueueProcessor class: polls DB for queued tasks, manages rate limiting, spawns daemon

**apps/api/src/middleware:**

- Purpose: Cross-cutting request/response handling
- Key files:
  - `auth.ts` — Validates session via Better Auth, extracts userId, blocks unauthorized requests
  - `error-handler.ts` — Global error handler: converts AppError to JSON response with status code

**apps/api/src/lib:**

- Purpose: Database connection, error classes, utilities
- Key files:
  - `db.ts` — Drizzle DB instance creation
  - `errors.ts` — AppError, NotFoundError, ValidationError, ConflictError classes

**packages/db/src/schema:**

- Purpose: Drizzle table definitions
- Contains: One file per entity (workspace.ts, task.ts, thread.ts, etc.)
- Pattern: `pgTable()` definitions with columns, relations, indexes
- Key files:
  - `workspace.ts` — workspace, workspace_member tables
  - `project.ts` — project table
  - `task.ts` — task table with status enum
  - `thread.ts` — thread, thread_message tables
  - `flow.ts` — flow, flow_step tables

**packages/daemon/src:**

- Purpose: Agent process orchestration
- Key files:
  - `daemon.ts` — FennecDaemon class: listens on Unix socket, spawns Claude CLI, buffers messages
  - `runtime.ts` — IDaemonRuntime interface, Unix socket I/O, process management
  - `claude.ts` — Claude CLI command construction and invocation
  - `delivery.ts` — Message buffering and API delivery with retry logic
  - `shared.ts` — DaemonMessage schema, DAEMON_VERSION, shared types
  - `index.ts` — Daemon startup entry point

**packages/sandbox/src/providers:**

- Purpose: Concrete sandbox implementations
- Contains: One file per provider (docker.ts, e2b.ts, mock.ts, daytona.ts)
- Pattern: Each implements ISandboxProvider interface with `launch()`, `execute()`, `cleanup()` methods

## Key File Locations

**Entry Points:**

| File                           | Purpose                                                          | Port        |
| ------------------------------ | ---------------------------------------------------------------- | ----------- |
| `apps/web/src/app/layout.tsx`  | Next.js root layout, provider setup                              | 3000        |
| `apps/api/src/index.ts`        | Hono server, middleware, route mounting, queue processor startup | 3001        |
| `packages/daemon/src/index.ts` | Daemon startup, runtime initialization                           | Unix socket |
| `apps/cli/src/index.ts`        | CLI entry point                                                  | N/A         |

**Configuration:**

| File                  | Purpose                                  |
| --------------------- | ---------------------------------------- |
| `docker-compose.yml`  | PostgreSQL (5434), Redis (6381)          |
| `turbo.json`          | Turborepo pipeline, task dependencies    |
| `pnpm-workspace.yaml` | pnpm workspace definitions               |
| `tsconfig.json`       | Root TypeScript config with path aliases |

**Core Logic:**

| File                                       | Purpose                                                           |
| ------------------------------------------ | ----------------------------------------------------------------- |
| `apps/api/src/services/queue.ts`           | ThreadQueueProcessor: polls for tasks, rate limits, spawns daemon |
| `apps/api/src/services/sandbox-manager.ts` | Sandbox provisioning and lifecycle                                |
| `apps/api/src/services/daemon-event.ts`    | Message delivery from daemon to database                          |
| `packages/daemon/src/daemon.ts`            | Message buffering, Claude CLI spawning, delivery retry            |
| `apps/web/src/lib/client.ts`               | API client with retry, cache, error handling                      |
| `apps/web/src/lib/websocket.ts`            | WebSocket connection manager                                      |

**Testing:**

| Location                          | Purpose                         |
| --------------------------------- | ------------------------------- |
| `apps/web/src/__tests__/`         | Vitest hook and component tests |
| `apps/api/src/__tests__/`         | Vitest route and service tests  |
| `packages/daemon/src/__tests__/`  | Daemon unit tests               |
| `packages/sandbox/src/__tests__/` | Sandbox provider tests          |
| `e2e/`                            | Playwright end-to-end tests     |

## Naming Conventions

**Files:**

- `*.ts` — TypeScript implementation files
- `*.types.ts` or `types.ts` — Type-only exports (interfaces, types, schemas)
- `*.test.ts` or `*.spec.ts` — Test files (Vitest)
- `*.e2e.ts` — E2E tests (Playwright)
- `page.tsx` — Next.js page (App Router)
- `layout.tsx` — Next.js layout
- `middleware.ts` — Middleware files

**Directories:**

- `routes/` — API route handlers
- `services/` — Business logic layer
- `middleware/` — HTTP middleware
- `lib/` — Utilities and helpers
- `components/` — React components (feature-organized)
- `hooks/` — Custom React hooks
- `api/` — Data-fetching hooks (frontend)
- `contexts/` — Context providers
- `types/` — Type definitions
- `schema/` — Database schema
- `providers/` — Pluggable implementations (e.g., sandbox providers)
- `__tests__/` — Test files

**Functions/Variables:**

- camelCase for functions and variables (e.g., `getWorkspaces`, `createWorkspace`)
- PascalCase for classes and components (e.g., `FennecDaemon`, `WorkspaceProvider`)
- SCREAMING_SNAKE_CASE for constants (e.g., `MAX_RETRIES`, `DEFAULT_POLL_INTERVAL_MS`)
- Prefix custom hooks with `use` (e.g., `useGetWorkspaces`, `useCreateWorkspace`)
- Prefix providers with `ISandbox` (e.g., `ISandboxProvider`)

## Where to Add New Code

**New Domain Entity (e.g., "template"):**

1. **Database schema** (executed first for other code to build):
   - Create `packages/db/src/schema/template.ts` with Drizzle table definition
   - Export from `packages/db/src/index.ts`

2. **Shared types**:
   - Create `packages/types/src/template.types.ts` if needed for cross-package reuse
   - Add exports to `packages/types/src/index.ts`

3. **Backend API**:
   - Create `apps/api/src/services/template.ts` with CRUD functions
   - Create `apps/api/src/routes/template.ts` with Hono router
   - Import and mount router in `apps/api/src/index.ts` with `app.route("/", templateRoutes)`

4. **Frontend hooks**:
   - Create `apps/web/src/api/template.ts` with `useGetTemplates()`, `useCreateTemplate()`, etc.
   - Each hook returns `{template, templateLoading, templateError, templateEmpty}`

5. **Frontend components**:
   - Create feature directory `apps/web/src/components/templates/`
   - Add component files (e.g., `TemplateCard.tsx`, `TemplateForm.tsx`)
   - Reference hooks from `apps/web/src/api/template.ts` in components

6. **Frontend pages**:
   - Add route in `apps/web/src/app/(dashboard)/templates/page.tsx`
   - Add detail page at `apps/web/src/app/(dashboard)/templates/[templateId]/page.tsx` if needed
   - Use hooks and components

**New Shared Utility:**

- Create function in `packages/utils/src/` or appropriate package
- Export from `packages/utils/src/index.ts`
- Import via `@fennec/utils` in other packages/apps

**New Middleware (API):**

- Create `apps/api/src/middleware/new-middleware.ts`
- Apply in `apps/api/src/index.ts` with `app.use()`
- Order matters: CORS first, then domain routes needing special auth (daemon), then general auth

**New Test:**

- Vitest: Create `.test.ts` file in same directory as code being tested
- E2E Playwright: Create `.e2e.ts` file in `e2e/`
- Run: `pnpm test` (Vitest) or `pnpm test:e2e` (Playwright)

## Special Directories

**containers/base:**

- Purpose: Base Docker image for sandboxed agent execution
- Generated: No (checked into git)
- Committed: Yes
- Used by: Sandbox Docker provider; copied into running containers

**e2e/:**

- Purpose: Playwright end-to-end tests
- Generated: No (test source files)
- Committed: Yes
- Results: Generated in `test-results/` (git-ignored)

**docs/project-management/:**

- Purpose: Phase plans, epics, stories, tasks, acceptance criteria
- Generated: No (hand-written project management)
- Committed: Yes
- Updated: After each story/epic completion

**docs/system-design/:**

- Purpose: Architecture diagrams, system design documents
- Generated: No
- Committed: Yes

**.planning/codebase/:**

- Purpose: GSD codebase analysis documents (ARCHITECTURE.md, STRUCTURE.md, CONVENTIONS.md, etc.)
- Generated: Yes (via `/gsd:map-codebase`)
- Committed: Yes
- Updated: When codebase structure significantly changes

**.turbo/cache/:**

- Purpose: Turborepo build cache
- Generated: Yes (by Turbo)
- Committed: No (.gitignored)

**node_modules/ and dist/:**

- Purpose: Dependencies and build output
- Generated: Yes
- Committed: No (.gitignored)

---

_Structure analysis: 2025-02-14_
