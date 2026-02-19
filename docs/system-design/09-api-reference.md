# 09 — API Reference

> All API surface area: REST routes, daemon message protocol, MCP tools, WebSocket protocol, and response formats.
>
> Primary sources: `apps/api/src/routes/`, `packages/mcp-server/src/`, `packages/daemon/`

---

## API Architecture

Fennec v2 uses a **Hono.js REST API** server running on port 8889. The Next.js frontend on port 3000 proxies `/api/*` requests to the API server.

Route files live in `apps/api/src/routes/`. Each route delegates to a service in `apps/api/src/services/` for business logic.

---

## Authentication Patterns

| Auth Type      | Mechanism                                        | Routes                                                |
| -------------- | ------------------------------------------------ | ----------------------------------------------------- |
| Public         | None                                             | `/health`, `/ready`, `/metrics`, `/auth/**`, `/ws/**` |
| Daemon token   | `X-Daemon-Token` or `Bearer` header              | `POST /daemon-event`                                  |
| Webhook        | HMAC-SHA256 signature                            | `POST /webhooks/github`                               |
| Session cookie | `better-auth.session_token` via `authMiddleware` | All other routes                                      |

See [07-authentication.md](./07-authentication.md) for full details.

---

## Response Format

All API responses follow a consistent envelope:

```typescript
// Success
{ data: T }
{ data: T, message: string }

// Error
{ error: { code: string, message: string } }
```

Common error codes: `UNAUTHORIZED`, `NOT_FOUND`, `VALIDATION_ERROR`, `FORBIDDEN`, `SERVER_ERROR`.

---

## REST API Routes

### Public Routes (No Auth)

#### Health & Monitoring

| Method | Path           | Description      |
| ------ | -------------- | ---------------- |
| GET    | `/api/health`  | Health check     |
| GET    | `/api/ready`   | Readiness check  |
| GET    | `/api/metrics` | Metrics endpoint |

#### CLI Auth

| Method | Path            | Auth   | Description             |
| ------ | --------------- | ------ | ----------------------- |
| GET    | `/api/auth/cli` | Cookie | Browser-based CLI login |

### Daemon Token Routes

#### Daemon Event

| Method | Path                | Auth             | Description            |
| ------ | ------------------- | ---------------- | ---------------------- |
| POST   | `/api/daemon-event` | `X-Daemon-Token` | Receive agent messages |

### Webhook Routes

#### GitHub Webhooks

| Method | Path                   | Auth           | Description                 |
| ------ | ---------------------- | -------------- | --------------------------- |
| POST   | `/api/webhooks/github` | HMAC signature | GitHub App webhook receiver |

Handles: PR events, comment events (mentions), check run events. Creates threads from `@fennec` mentions and triggers workflow automations.

### Session-Authenticated Routes

All routes below require a valid `better-auth.session_token` cookie.

#### Workspaces

| Method | Path                               | Description            |
| ------ | ---------------------------------- | ---------------------- |
| GET    | `/api/workspaces`                  | List user's workspaces |
| POST   | `/api/workspaces`                  | Create workspace       |
| GET    | `/api/workspaces/:id`              | Get workspace by ID    |
| PUT    | `/api/workspaces/:id`              | Update workspace       |
| DELETE | `/api/workspaces/:id`              | Delete workspace       |
| GET    | `/api/workspaces/:id/members`      | List workspace members |
| POST   | `/api/workspaces/:id/members`      | Add member             |
| PUT    | `/api/workspaces/:id/members/:mid` | Update member role     |
| DELETE | `/api/workspaces/:id/members/:mid` | Remove member          |

#### Projects

| Method | Path                            | Description       |
| ------ | ------------------------------- | ----------------- |
| GET    | `/api/workspaces/:wid/projects` | List projects     |
| POST   | `/api/workspaces/:wid/projects` | Create project    |
| GET    | `/api/projects/:id`             | Get project by ID |
| PUT    | `/api/projects/:id`             | Update project    |
| DELETE | `/api/projects/:id`             | Delete project    |
| POST   | `/api/projects/:id/archive`     | Archive project   |

#### Threads

| Method | Path                                           | Description                             |
| ------ | ---------------------------------------------- | --------------------------------------- |
| GET    | `/api/projects/:pid/threads`                   | List threads in project                 |
| POST   | `/api/projects/:pid/threads`                   | Create thread                           |
| GET    | `/api/projects/:pid/threads/:id`               | Get thread by ID                        |
| PUT    | `/api/projects/:pid/threads/:id`               | Update thread                           |
| DELETE | `/api/projects/:pid/threads/:id`               | Delete thread                           |
| POST   | `/api/projects/:pid/threads/:id/archive`       | Archive thread                          |
| GET    | `/api/threads/:id`                             | Get thread (CLI-friendly, no projectId) |
| PUT    | `/api/threads/:id`                             | Update thread (CLI-friendly)            |
| GET    | `/api/threads/:id/messages`                    | Get thread messages                     |
| POST   | `/api/threads/:id/messages`                    | Create message                          |
| GET    | `/api/threads/:id/turns`                       | Get thread turns                        |
| POST   | `/api/threads/:id/dispatch`                    | Send message and dispatch to agent      |
| POST   | `/api/threads/:id/stop`                        | Stop running agent                      |
| POST   | `/api/threads/:id/complete`                    | Mark thread complete                    |
| POST   | `/api/threads/:id/reopen`                      | Reopen completed thread                 |
| POST   | `/api/threads/:id/messages/sync`               | Sync local CLI messages                 |
| POST   | `/api/projects/:pid/threads/:id/messages/sync` | Sync messages (project-scoped)          |
| GET    | `/api/projects/:pid/threads/:id/session`       | Get session data                        |

#### Thread Locking

| Method | Path                                  | Description                      |
| ------ | ------------------------------------- | -------------------------------- |
| POST   | `/api/threads/:id/lock`               | Acquire lock                     |
| DELETE | `/api/threads/:id/lock`               | Release lock                     |
| GET    | `/api/threads/:id/lock`               | Get lock status                  |
| GET    | `/api/projects/:pid/threads/:id/lock` | Get lock status (project-scoped) |

#### Thread GitHub Integration

| Method | Path                          | Description     |
| ------ | ----------------------------- | --------------- |
| GET    | `/api/threads/:id/pr`         | Get PR info     |
| GET    | `/api/threads/:id/prs`        | List PRs        |
| GET    | `/api/threads/:id/check-runs` | List check runs |

#### Tasks

| Method | Path                                  | Description                                 |
| ------ | ------------------------------------- | ------------------------------------------- |
| GET    | `/api/projects/:pid/tasks`            | List tasks (filterable by status, priority) |
| POST   | `/api/projects/:pid/tasks`            | Create task                                 |
| GET    | `/api/projects/:pid/tasks/:id`        | Get task                                    |
| PUT    | `/api/projects/:pid/tasks/:id`        | Update task                                 |
| DELETE | `/api/projects/:pid/tasks/:id`        | Delete task                                 |
| POST   | `/api/projects/:pid/tasks/:id/assign` | Assign task                                 |
| POST   | `/api/projects/:pid/tasks/:id/retry`  | Retry failed task                           |

#### Sprints

| Method | Path                                      | Description         |
| ------ | ----------------------------------------- | ------------------- |
| GET    | `/api/projects/:pid/sprints`              | List sprints        |
| POST   | `/api/projects/:pid/sprints`              | Create sprint       |
| GET    | `/api/projects/:pid/sprints/:id`          | Get sprint          |
| PUT    | `/api/projects/:pid/sprints/:id`          | Update sprint       |
| DELETE | `/api/projects/:pid/sprints/:id`          | Delete sprint       |
| GET    | `/api/projects/:pid/sprints/:id/progress` | Get sprint progress |
| POST   | `/api/projects/:pid/sprints/:id/start`    | Start sprint        |
| POST   | `/api/projects/:pid/sprints/:id/complete` | Complete sprint     |

#### Credentials

| Method | Path                               | Description       |
| ------ | ---------------------------------- | ----------------- |
| GET    | `/api/workspaces/:wid/credentials` | List credentials  |
| POST   | `/api/workspaces/:wid/credentials` | Create credential |
| PUT    | `/api/credentials/:id`             | Update credential |
| DELETE | `/api/credentials/:id`             | Delete credential |

#### Settings

| Method | Path                                 | Description           |
| ------ | ------------------------------------ | --------------------- |
| GET    | `/api/workspaces/:wid/settings`      | Get all settings      |
| GET    | `/api/workspaces/:wid/settings/:key` | Get single setting    |
| PUT    | `/api/workspaces/:wid/settings`      | Bulk update settings  |
| PUT    | `/api/workspaces/:wid/settings/:key` | Update single setting |
| DELETE | `/api/workspaces/:wid/settings/:key` | Delete setting        |

#### Knowledge Base

| Method | Path                                          | Description      |
| ------ | --------------------------------------------- | ---------------- |
| GET    | `/api/workspaces/:wid/knowledge`              | List documents   |
| GET    | `/api/workspaces/:wid/knowledge/search?q=...` | Search documents |
| GET    | `/api/workspaces/:wid/knowledge/:id`          | Get document     |
| POST   | `/api/workspaces/:wid/knowledge`              | Create document  |
| PUT    | `/api/workspaces/:wid/knowledge/:id`          | Update document  |
| DELETE | `/api/workspaces/:wid/knowledge/:id`          | Delete document  |

#### Environment Variables

| Method | Path                         | Description    |
| ------ | ---------------------------- | -------------- |
| GET    | `/api/repositories/:rid/env` | List env vars  |
| POST   | `/api/repositories/:rid/env` | Create env var |
| PUT    | `/api/env/:id`               | Update env var |
| DELETE | `/api/env/:id`               | Delete env var |

#### Sandbox Management

| Method | Path                                  | Description          |
| ------ | ------------------------------------- | -------------------- |
| GET    | `/api/threads/:tid/sandbox/status`    | Get sandbox status   |
| POST   | `/api/threads/:tid/sandbox/extend`    | Extend sandbox life  |
| POST   | `/api/threads/:tid/sandbox/hibernate` | Hibernate sandbox    |
| GET    | `/api/threads/:tid/sandbox/env`       | Get sandbox env vars |
| POST   | `/api/threads/:tid/sandbox/keepalive` | Keepalive heartbeat  |

#### Other Routes

| File              | Path prefix | Description                  |
| ----------------- | ----------- | ---------------------------- |
| `activity.ts`     | `/api/...`  | Activity feed                |
| `admin.ts`        | `/api/...`  | Admin operations             |
| `automation.ts`   | `/api/...`  | Workflow automations         |
| `billing.ts`      | `/api/...`  | Billing management           |
| `budget.ts`       | `/api/...`  | Budget tracking              |
| `cost.ts`         | `/api/...`  | Cost tracking                |
| `dashboard.ts`    | `/api/...`  | Dashboard data               |
| `flow.ts`         | `/api/...`  | Workflow flows               |
| `github-repos.ts` | `/api/...`  | GitHub repository management |
| `harnesses.ts`    | `/api/...`  | Test harness configuration   |
| `integrations.ts` | `/api/...`  | Third-party integrations     |
| `mcp-config.ts`   | `/api/...`  | MCP server configuration     |
| `onboarding.ts`   | `/api/...`  | Onboarding flow              |
| `personas.ts`     | `/api/...`  | Agent personas               |
| `repository.ts`   | `/api/...`  | Repository management        |
| `setup-script.ts` | `/api/...`  | Sandbox setup scripts        |
| `skills.ts`       | `/api/...`  | Agent skills                 |
| `templates.ts`    | `/api/...`  | Thread/task templates        |
| `thread-queue.ts` | `/api/...`  | Thread queue management      |
| `webhook-flow.ts` | `/api/...`  | Webhook-triggered flows      |

---

## CLI API (ORPC)

File: `apps/api/src/routes/cli.ts`

An ORPC contract is defined at `/api/cli/*` for structured CLI-to-server communication. Currently returns 501 — CLI commands use the standard REST routes directly.

The ORPC router defines handlers for:

- `auth.{login, status, session}` — identity
- `threads.{list, create, show, getMessages}` — thread operations
- `tasks.{list, show}` — task queries
- `session.{lock, unlock, status, pull, push, sync}` — session management
- `dashboard.overview` — project overview

---

## Daemon Event API

Route: `POST /api/daemon-event`
Auth: `X-Daemon-Token` header (or `Authorization: Bearer`)

```typescript
// Request body
{
  threadId: string;
  threadChatId: string;
  messages: ClaudeMessage[];
  timezone: string;        // default "UTC"
  messageId?: string;      // idempotency key
}
```

Features:

- **Idempotency**: If `messageId` is provided, checks for duplicate delivery within 5 minutes
- **Realtime broadcast**: After DB insert, broadcasts agent output, status changes, and turn completions via WebSocket
- **Fire-and-forget**: Broadcast errors are logged but do not fail the request

---

## Daemon Message Protocol

### Unix Socket Messages (Server to Daemon)

```typescript
// Start agent
{ type: "claude"; token: string; prompt: string; model: string;
  agent: AIAgent; agentVersion: number; sessionId: string | null;
  threadId: string; threadChatId: string;
  featureFlags?: FeatureFlags; permissionMode?: "allowAll" | "plan";
  useCredits?: boolean }

// Stop specific process
{ type: "stop"; threadId: string; threadChatId: string; token: string }

// Kill all processes and exit
{ type: "kill" }

// Health check
{ type: "ping" }
```

### Agent Output Messages (Daemon to Server)

```typescript
// System init
{ type: "system"; subtype: "init"; session_id: string; tools: string[]; mcp_servers?: unknown }

// Agent message
{ type: "assistant"; message: MessageParam; parent_tool_use_id: string | null; session_id: string }

// User message (tool results)
{ type: "user"; message: MessageParam; parent_tool_use_id: string | null; session_id: string }

// Success result
{ type: "result"; subtype: "success"; total_cost_usd: number; duration_ms: number;
  is_error: boolean; num_turns: number; result: string; session_id: string }

// Max turns error
{ type: "result"; subtype: "error_max_turns"; ... }

// Execution error
{ type: "result"; subtype: "error_during_execution"; error: string; ... }

// Custom stop (user stopped)
{ type: "custom-stop"; session_id: null; duration_ms: number }

// Custom error (process crashed)
{ type: "custom-error"; session_id: null; duration_ms: number; error_info?: string }
```

---

## MCP Server Tools

Package: `packages/mcp-server/`
Transport: stdio (runs inside sandbox, agent connects via MCP config)

| Tool                      | Description                            | Parameters                             |
| ------------------------- | -------------------------------------- | -------------------------------------- |
| `fennec_get_context`      | Get workspace, project, thread context | None                                   |
| `fennec_list_tasks`       | Query tasks with filters               | `status?`, `sprintId?`, `threadId?`    |
| `fennec_create_task`      | Create one or more tasks               | `tasks` (single object or array)       |
| `fennec_update_task`      | Update one or more tasks               | `updates` (single object or array)     |
| `fennec_send_message`     | Post message to a thread               | `content`, `threadId?`                 |
| `fennec_search_knowledge` | Search workspace knowledge base        | `query`, `scope?` (skills/threads/all) |

The MCP server authenticates using context injected at sandbox startup (daemon token, thread/project/workspace IDs).

---

## WebSocket API

WebSocket endpoints for real-time communication:

| Path                                   | Channel Type | Description                |
| -------------------------------------- | ------------ | -------------------------- |
| `/api/ws/thread/:threadId`             | Thread       | Agent output, status       |
| `/api/ws/user`                         | User         | Thread/task/sprint updates |
| `/api/ws/sandbox/:sandboxId/:provider` | Sandbox      | PTY terminal I/O           |

Auth: `?token=<session_token>` query parameter. See [05-realtime-communication.md](./05-realtime-communication.md) for details.
