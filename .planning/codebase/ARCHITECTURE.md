# Architecture

**Analysis Date:** 2025-02-14

## Pattern Overview

**Overall:** Three-tier microservice architecture with isolated packages, pnpm workspaces, and Turborepo build orchestration. Frontend-backend separation with daemon agent orchestration for task execution.

**Key Characteristics:**

- **Monorepo structure** — Apps (web, api, cli) and packages (@fennec/\*) managed via pnpm workspaces and Turborepo
- **Domain-driven separation** — Each entity domain (workspace, project, task, thread) has a discrete route + service pair
- **Thin controllers, thick services** — Routes delegate immediately to services; all business logic in services with DB injection
- **WebSocket real-time updates** — Custom client at `apps/web/src/lib/websocket.ts` for live message streaming
- **Daemon process orchestration** — `@fennec/daemon` spawns Claude CLI processes, buffers messages, delivers via API
- **Sandbox provider abstraction** — `@fennec/sandbox` abstracts Docker, E2B, Mock, and Daytona providers
- **Queue-based task processing** — `ThreadQueueProcessor` at `apps/api/src/services/queue.ts` polls for queued tasks with per-workspace rate limiting

## Layers

**Frontend (Next.js):**

- Purpose: User interface, client-side state management, real-time message streaming
- Location: `apps/web/src/`
- Contains: React pages (App Router), API data hooks, contexts, components, UI utilities
- Depends on: Backend API via `apiClient` (`apps/web/src/lib/client.ts`), auth context, query client
- Used by: End users via browser

**API Server (Hono):**

- Purpose: REST API, authentication, business logic orchestration, queue processing
- Location: `apps/api/src/`
- Contains: Route handlers, domain services, middleware, DB utilities
- Depends on: PostgreSQL database via Drizzle, Better Auth, @fennec/daemon, @fennec/sandbox
- Used by: Frontend, daemon process (for event delivery), CLI

**Daemon Process (@fennec/daemon):**

- Purpose: Agent process spawning, message buffering, delivery to API
- Location: `packages/daemon/src/`
- Contains: Core daemon class, Claude CLI wrapper, message buffering, retry logic, runtime abstraction
- Depends on: Unix socket communication, HTTP client for API delivery, agent frontmatter parsing
- Used by: Queue processor (spawned on task execution)

**Sandbox Providers (@fennec/sandbox):**

- Purpose: Abstraction over execution environments
- Location: `packages/sandbox/src/`
- Contains: Provider interface, Docker/E2B/Mock/Daytona implementations, setup utilities
- Depends on: Docker SDK, E2B SDK (or configured provider)
- Used by: Daemon, sandbox manager service

**Database (@fennec/db):**

- Purpose: Schema definition, Drizzle ORM
- Location: `packages/db/src/`
- Contains: Drizzle schema definitions, migrations
- Depends on: PostgreSQL driver
- Used by: API services, daemon

**Authentication (@fennec/auth):**

- Purpose: Session management, user/auth endpoints via Better Auth
- Location: `packages/auth/src/`
- Contains: Better Auth config, server-side handler, client exports
- Depends on: Better Auth library, PostgreSQL
- Used by: API middleware, frontend client

## Data Flow

**User Message to Task Execution:**

1. User sends message in thread → Frontend calls `POST /api/threads/{id}/messages`
2. API creates thread message, returns immediately, triggers queue processing
3. `ThreadQueueProcessor` polls DB every 2s, finds queued messages for workspace
4. Queue processor calls `getOrCreateSandboxForThread()` to provision sandbox
5. Sandbox created (Docker/E2B), git cloned if needed, environment variables injected
6. Queue processor writes task to Unix socket → `@fennec/daemon` spawns `claude` CLI
7. Claude CLI runs with `--output-format stream-json`, writes structured messages to stdout
8. Daemon buffers JSON messages, groups by `threadChatId`, flushes every 1s
9. Daemon delivers buffered messages via `POST /api/daemon-event` (daemon token auth)
10. `daemonEventService.handleDaemonEvent()` inserts messages into thread_messages table
11. API emits WebSocket message to subscribed frontend clients
12. Frontend receives via `WebSocket` → re-queries thread messages → re-renders chat

**Real-time Updates:**

1. Frontend opens WebSocket connection to `ws://localhost:3001/api/realtime`
2. Upon new thread message arrival at API, broadcast event to all connected clients
3. Frontend receives update → invalidates `["threads", threadId, "messages"]` query
4. React Query refetches → UI updates

**State Management:**

- **API-driven** — Single source of truth is PostgreSQL database
- **Client-side caching** — React Query caches responses with TTL-based invalidation
- **Optimistic updates** — Some mutations use `onMutate` to update UI before server response
- **Real-time sync** — WebSocket broadcasts ensure all connected clients see updates

## Key Abstractions

**Service Pattern:**

- Purpose: Encapsulate business logic with dependency injection
- Examples: `apps/api/src/services/workspace.ts`, `apps/api/src/services/task.ts`, `apps/api/src/services/queue.ts`
- Pattern: Pure async functions accepting `{db, userId?, ...params}` and returning typed data or throwing `AppError` subclasses
- Benefits: Testable (inject mock DB), reusable across routes, clear contracts

**Route Pattern:**

- Purpose: HTTP entry points with validation and error handling
- Examples: `apps/api/src/routes/workspace.ts`, `apps/api/src/routes/thread.ts`
- Pattern: Thin Hono router with `try-catch`, request validation via `c.req.json()`, delegation to services, standardized error handling
- Standard response: `{data, message?}` or error with status code

**Hook Pattern (Frontend):**

- Purpose: Data fetching, mutation, and derived state in React
- Examples: `apps/web/src/api/workspace.ts`, `apps/web/src/api/task.ts`, `apps/web/src/api/thread.ts`
- Pattern: Exported functions like `useGetWorkspaces()`, `useCreateWorkspace()` returning `{resource, resourceLoading, resourceError, resourceEmpty}`
- Benefits: Domain-driven organization, consistent API, memoized for performance

**Provider Abstraction (@fennec/sandbox):**

- Purpose: Support multiple sandbox backends without coupling
- Pattern: `ISandboxProvider` interface with `launch()`, `execute()`, `cleanup()` methods; concrete implementations for Docker, E2B, Mock, Daytona
- Benefits: Easy to swap providers, test with Mock, deploy to E2B in production

**Error Handling:**

- Purpose: Structured error responses with HTTP status codes
- Pattern: Custom `AppError` subclasses (`NotFoundError`, `ValidationError`, `ConflictError`) with status codes and error codes
- Benefits: Consistent API error format, easy client-side error handling

## Entry Points

**Frontend (Next.js):**

- Location: `apps/web/src/app/layout.tsx` → `apps/web/src/app/(dashboard)/page.tsx`
- Triggers: Browser navigation to `http://localhost:3000`
- Responsibilities: Load providers (QueryProvider, ThemeProvider), render page layouts, mount dashboard or auth flows

**API Server (Hono):**

- Location: `apps/api/src/index.ts`
- Triggers: `pnpm dev` starts server on port 3001
- Responsibilities: Mount CORS, health check, auth routes, domain routes, start queue processor on startup

**Daemon Process:**

- Location: `packages/daemon/src/index.ts` → spawned by `ThreadQueueProcessor.tick()`
- Triggers: Queue processor finds queued task → writes to Unix socket
- Responsibilities: Listen on Unix socket, spawn Claude CLI, buffer/deliver messages

**CLI:**

- Location: `apps/cli/src/`
- Triggers: User runs `fennec` command
- Responsibilities: Command parsing, task creation, local testing

## Error Handling

**Strategy:** Exception-based with typed error classes, consistent API response format

**Patterns:**

1. **Service Layer:**

   ```typescript
   // Services throw AppError subclasses
   export async function getWorkspaceById({ db, workspaceId }) {
     const [row] = await db
       .select()
       .from(workspace)
       .where(eq(workspace.id, workspaceId));
     if (!row) throw new NotFoundError("Workspace", workspaceId); // 404
     return row;
   }
   ```

2. **Route Layer:**

   ```typescript
   // Routes catch and delegate to error handler
   app.get("/workspaces/:id", async (c) => {
     try {
       const data = await workspaceService.getWorkspaceById({...});
       return c.json({ data });
     } catch (err) {
       return handleError(err as Error, c);
     }
   });
   ```

3. **Error Handler Middleware:**

   ```typescript
   // handleError converts AppError to standardized JSON response
   export function handleError(err: Error, c: Context) {
     if (err instanceof AppError) {
       return c.json(
         { error: { code: err.code, message: err.message } },
         err.statusCode,
       );
     }
     return c.json(
       { error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
       500,
     );
   }
   ```

4. **Frontend Fetch Client:**
   ```typescript
   // apiClient throws ApiError with retry logic
   export class ApiError extends Error {
     get isRetryable(): boolean {
       return this.status >= 500 || this.status === 0;
     }
   }
   // Retries 5xx errors with exponential backoff
   ```

## Cross-Cutting Concerns

**Logging:**

- Frontend: `console.log()` and `console.warn()` for client-side debug, retry backoff info
- API: `console.log()` for server startup, queue processor ticks, errors logged via `handleError`
- Daemon: Structured logger at `packages/daemon/src/logger.ts` with `info()`, `warn()`, `error()` methods

**Validation:**

- Frontend: React Hook Form for user input in components; API client validates response types via `c.req.json()`
- API: Zod schemas (e.g., `DaemonEventBodySchema` in daemon-event route); request body validation before service call
- Services: Type signatures enforce required parameters; DB schema enforces NOT NULL constraints

**Authentication:**

- Middleware at `apps/api/src/middleware/auth.ts` checks `better-auth.session_token` cookie via Better Auth API
- Public routes (health, auth endpoints) bypass middleware (mounted before `authMiddleware`)
- Daemon token auth via `X-Daemon-Token` header checked with constant-time comparison (prevents timing attacks)
- Frontend: `@fennec/auth/client` exports `useSession()` hook; middleware.ts redirects unauthenticated users to login

**Authorization:**

- Workspace scoping: Services filter by workspace membership via workspace_member table
- No explicit role-based access control implemented yet; member roles (owner, editor, viewer) stored but not enforced

---

_Architecture analysis: 2025-02-14_
