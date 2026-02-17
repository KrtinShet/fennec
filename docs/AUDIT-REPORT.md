# Fennec v2 Comprehensive Audit Report

**Date**: 2026-02-17
**Audited by**: 6 parallel agents (API, Web, CLI, Packages, Pipeline, Build)
**Total Issues Found**: 164+

## Summary

| Area                                           | Critical | High   | Medium | Low    | Total   |
| ---------------------------------------------- | -------- | ------ | ------ | ------ | ------- |
| API Server                                     | 3        | 8      | 14     | 9      | 34      |
| Execution Pipeline                             | 4        | 7      | 10     | 6      | 27      |
| Packages (types, utils, mcp)                   | 3        | 7      | 12     | 7      | 29      |
| Packages (db, auth, daemon, sandbox, realtime) | 1        | 9      | 17     | 12     | 39      |
| CLI                                            | 5        | 6      | 8      | 5      | 24      |
| Web Frontend                                   | 1        | 6      | 12     | 7      | 26      |
| Build/Test                                     | 0        | 0      | 2      | 2      | 4       |
| **Total**                                      | **17**   | **43** | **75** | **48** | **183** |

_Note: Some issues overlap between audit tracks (e.g., pipeline + API). Deduplicated count is ~160._

---

## Priority Fix Order

Issues are grouped into fix batches, ordered by impact on the core execution loop.

### Batch 1: Execution Pipeline (BLOCKING — nothing works without this)

| ID   | Severity | Issue                                                                                   | File(s)                                               |
| ---- | -------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| P-C1 | Critical | Thread lock never released after task execution — blocks thread for 24h                 | `apps/api/src/services/queue.ts:370-386`              |
| P-C4 | Critical | sandboxStatus set to "stopped" on success — forces re-provisioning every turn           | `apps/api/src/services/daemon-event.ts:203`           |
| P-C2 | Critical | Dual processing systems (queue + turn-processor) with no coordination — race conditions | `apps/api/src/services/queue.ts`, `turn-processor.ts` |
| P-C3 | Critical | Dispatch creates turn but doesn't set explicit status; hardcodes model/permissionMode   | `apps/api/src/services/thread-status.ts:217-234`      |
| P-M1 | Medium   | Daemon health check hits HTTP port 7832 — daemon uses Unix socket, always times out     | `packages/sandbox/src/daemon.ts:91`                   |
| P-M2 | Medium   | `sendMessageToDaemon` uses HTTP endpoint that doesn't exist                             | `packages/sandbox/src/daemon.ts:135-157`              |
| P-M3 | Medium   | `installDaemon` and `startDaemon` are never called during provisioning                  | `packages/sandbox/src/daemon.ts:15-80`                |
| P-H5 | High     | Daemon teardown sends kill message to itself — race condition, potential message loss   | `packages/daemon/src/daemon.ts:714-717`               |
| P-H6 | High     | `exitProcess()` kills entire process group with SIGKILL                                 | `packages/daemon/src/runtime.ts:95-96`                |
| P-H7 | High     | Unix socket listener rebinds on every connection close — breaks multi-client            | `packages/daemon/src/runtime.ts:152-163`              |
| P-H1 | High     | `onAgentTurnComplete` doesn't dispatch turn to daemon — 2s polling delay                | `apps/api/src/services/thread-status.ts:83-115`       |
| P-H2 | High     | Task cascade uses threadChatId as taskId — mismatch for turn-based execution            | `apps/api/src/services/daemon-event.ts:253-270`       |
| P-H3 | High     | Sandbox cleanup holds DB transaction lock while calling `docker stop`                   | `apps/api/src/services/sandbox-manager.ts:54-68`      |
| P-H4 | High     | Rate limiter token bucket leaks memory — never evicted                                  | `apps/api/src/services/queue.ts:29-55`                |

### Batch 2: Security & Authorization (CRITICAL — data exposure)

| ID       | Severity | Issue                                                                                               | File(s)                                                                                 |
| -------- | -------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| A-C2     | Critical | GET/PUT/DELETE `/projects/:id` have NO workspace membership check — any user can access any project | `apps/api/src/routes/project.ts:69-116`                                                 |
| A-H4     | High     | Thread queue retry endpoint has no workspace membership check                                       | `apps/api/src/routes/thread-queue.ts:68-91`                                             |
| C-H5     | High     | `thread show` and `session pull` bypass project-scoping — any thread accessible by ID               | `apps/cli/src/commands/thread.ts:133`                                                   |
| A-M14-22 | Medium   | 10 service functions lack workspace/resource ownership checks                                       | `services/credentials.ts`, `environment.ts`, `knowledge.ts`, `skills.ts`, `personas.ts` |
| W-H3     | High     | Settings page stores API keys in localStorage — XSS vulnerability                                   | `apps/web/src/app/(dashboard)/settings/page.tsx:194-215`                                |
| C-M1     | Medium   | Shell injection in `git.ts:commitAll` via unsanitized message                                       | `apps/cli/src/lib/git.ts:51`                                                            |
| C-M2     | Medium   | Shell injection in `git.ts:cloneOrCheckout` via branch/repoUrl                                      | `apps/cli/src/lib/git.ts:18,27`                                                         |
| P-M9     | Medium   | `DAEMON_SECRET ?? ""` allows empty token — effectively no auth                                      | Multiple files                                                                          |

### Batch 3: CLI Auth & MCP (BLOCKING — CLI can't authenticate)

| ID   | Severity | Issue                                                                        | File(s)                                                                  |
| ---- | -------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| C-C2 | Critical | `auth status` sends Bearer token to public endpoint — auth validation broken | `apps/cli/src/commands/auth.ts:33`, `apps/api/src/middleware/auth.ts:22` |
| C-H2 | High     | MCP config reads `credentials.json` but auth saves to `config.json`          | `apps/cli/src/lib/mcp-config.ts:72` vs `config.ts:14`                    |
| C-H3 | High     | MCP config reads `config.apiUrl` but field is `config.apiEndpoint`           | `apps/cli/src/lib/mcp-config.ts:93`                                      |
| C-C5 | Critical | `session status` double-unwraps response — `lockInfo.data` is undefined      | `apps/cli/src/commands/session.ts:268-276`                               |
| C-C3 | Critical | `session push` request body doesn't match API expectations                   | `apps/cli/src/commands/session.ts:407-416`                               |

### Batch 4: API Server Correctness

| ID    | Severity | Issue                                                                          | File(s)                                        |
| ----- | -------- | ------------------------------------------------------------------------------ | ---------------------------------------------- |
| A-C1  | Critical | Local error classes don't extend AppError — lock conflicts return 500          | `apps/api/src/services/thread.ts:129-143`      |
| A-C3  | Critical | Billing service imports DB type from wrong path                                | `apps/api/src/services/billing.ts:9`           |
| A-H8  | High     | CLI route creates threads with empty `workspaceId: ""`                         | `apps/api/src/routes/cli.ts:67`                |
| A-H5  | High     | Flow routes have no try/catch error handling (13 routes)                       | `apps/api/src/routes/flow.ts`                  |
| A-H10 | High     | Flow custom error classes don't extend AppError                                | `apps/api/src/services/flow-engine.ts:37-60`   |
| A-H11 | High     | Automation update skips validation when only config is provided                | `apps/api/src/services/automation.ts:256-260`  |
| A-L31 | Low      | `processDueAutomations` reads `triggerConfig.cron` but schema uses `.schedule` | `apps/api/src/services/flow-engine.ts:660-716` |
| A-L32 | Low      | `template-applier.ts` imports from non-existent `@fennec/templates`            | `apps/api/src/services/template-applier.ts:1`  |
| A-M25 | Medium   | `Promise.race` timeout timer never cleared — leaks timers                      | `apps/api/src/services/flow-engine.ts:120-125` |
| A-M23 | Medium   | `updateWebhookMapping` returns `row!` without null check                       | `apps/api/src/services/webhook-flow.ts:80-87`  |

### Batch 5: Web Frontend UX

| ID    | Severity | Issue                                                                        | File(s)                                                                                              |
| ----- | -------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| W-C1  | Critical | Triple WebSocket connections per user — 3 independent WS connections         | `contexts/notification-context.tsx`, `hooks/use-live-task-stream.ts`, `hooks/use-realtime-events.ts` |
| W-H6  | High     | 10 locations use `workspaces[0]` instead of context — breaks multi-workspace | Multiple components                                                                                  |
| W-H2  | High     | `useCreateTask` silently drops `model` and `agentHarness` params             | `api/task.ts:86-100`                                                                                 |
| W-H4  | High     | `workspace-context.tsx` `createWorkspace` drops `type` parameter             | `contexts/workspace-context.tsx`                                                                     |
| W-H5  | High     | Flows "Save" button does nothing — no API call                               | `app/(dashboard)/flows/new/page.tsx:230`                                                             |
| W-H7  | High     | `task-detail-sheet.tsx` uses wrong API paths (missing `/api/` prefix)        | `components/tasks/task-detail-sheet.tsx:95,119`                                                      |
| W-M11 | Medium   | Sidebar uses `<a href>` instead of Next.js `<Link>` — full page reloads      | `sidebar/sidebar.tsx:97`, `mobile-sidebar.tsx`                                                       |
| W-M16 | Medium   | `link-project-dialog.tsx` uses wrong API paths                               | `components/workspace/link-project-dialog.tsx:44,79`                                                 |
| W-M18 | Medium   | Artificial delays (500-600ms) in chat action cards                           | `sprint-action-card.tsx`, `task-action-card.tsx`                                                     |
| W-M19 | Medium   | Task proposal card has hardcoded sprint names                                | `components/chat/task-proposal-card.tsx:444-449`                                                     |

### Batch 6: DB Schema & Package Infrastructure

| ID     | Severity | Issue                                                                                         | File(s)                                                                        |
| ------ | -------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| DB-C1  | Critical | ThreadStatus enum mismatch — types has "deleted", DB doesn't                                  | `packages/db/src/schema/thread.ts:30-37` vs `packages/types/src/thread.ts:1-8` |
| DB-H2  | High     | Inconsistent timestamp timezone handling — some `withTimezone: true`, some bare `timestamp()` | Multiple schema files                                                          |
| DB-H3  | High     | Sprint type missing `workspaceId` field vs DB schema                                          | `packages/types/src/sprint.ts`                                                 |
| DB-H5  | High     | Workspace type missing description, budget fields vs DB schema                                | `packages/types/src/workspace.ts`                                              |
| DB-H6  | High     | Project type missing `status` field vs DB schema                                              | `packages/types/src/project.ts`                                                |
| DB-H27 | High     | E2B dependency in devDependencies, not dependencies — prod will break                         | `packages/sandbox/package.json`                                                |
| DB-H21 | High     | Daemon MessageDelivery class unused — production uses untested inline logic                   | `packages/daemon/src/delivery.ts`                                              |
| DB-M8  | Medium   | `real` (float32) used for financial amounts — precision loss                                  | `packages/db/src/schema/cost.ts`, `billing.ts`                                 |
| DB-M10 | Medium   | workspaceMember missing unique constraint on (workspaceId, userId)                            | `packages/db/src/schema/workspace.ts`                                          |
| DB-M16 | Medium   | GitHub OAuth `repo` scope overly broad — full read/write to private repos                     | `packages/auth/src/index.ts:28`                                                |
| DB-M32 | Medium   | Module-level mutable state in broadcast helpers — memory leak                                 | `packages/realtime/src/channels/broadcast-helpers.ts`                          |
| DB-M34 | Medium   | Idle timer leak in sandbox-channel resetIdleTimer                                             | `packages/realtime/src/channels/sandbox-channel.ts`                            |
| DB-M46 | Medium   | Vitest version mismatch across packages (v2, v3, v4)                                          | Multiple package.json                                                          |

### Batch 7: Types Completeness & Code Quality

| ID    | Severity | Issue                                                                | File(s)                                             |
| ----- | -------- | -------------------------------------------------------------------- | --------------------------------------------------- |
| K-C1  | Critical | `@fennec/utils` missing vitest devDependency (KNOWN)                 | `packages/utils/package.json`                       |
| K-C2  | Critical | MCP `search-knowledge` tool is a stub — always returns empty         | `packages/mcp-server/src/tools/search-knowledge.ts` |
| K-H10 | High     | 27 DB schema tables but only 11 have types — 16 entities untyped     | `packages/types/src/` vs `packages/db/src/schema/`  |
| K-H4  | High     | Date vs String inconsistency in billing types                        | `packages/types/src/billing.ts`                     |
| K-H9  | High     | Incomplete Message type — missing metadata, source, token count      | `packages/types/src/message.ts`                     |
| K-M8  | Medium   | ClaudeAdapter `_tmpFiles` shared across invocations — race condition | `packages/daemon/src/adapters/claude.ts:21`         |
| K-M10 | Medium   | Dedup key doesn't include threadChatId — can drop duplicate messages | `apps/api/src/services/daemon-event.ts:39-48`       |

### Batch 7: Dead Code & Tech Debt Cleanup

| ID    | Severity | Issue                                                                 | File(s)                                                    |
| ----- | -------- | --------------------------------------------------------------------- | ---------------------------------------------------------- |
| C-C1  | Critical | ORPC client is 100% dead code — all CLI uses raw REST                 | `apps/cli/src/lib/client.ts`, `apps/api/src/routes/cli.ts` |
| A-L30 | Low      | CLI Hono route returns 501 for all requests — ORPC never mounted      | `apps/api/src/routes/cli.ts:283-292`                       |
| C-H4  | High     | 3 duplicated `resolveProjectId()` functions across CLI commands       | `commands/thread.ts`, `task.ts`, `status.ts`               |
| P-M4  | Medium   | Duplicated `resolveRepoCredentials` in queue.ts and turn-processor.ts | Both processor files                                       |
| W-M9  | Medium   | `lib/fetcher.ts` is dead code — duplicates `lib/client.ts`            | `apps/web/src/lib/fetcher.ts`                              |
| C-L3  | Low      | `manifest.ts:listSessions` function is unused                         | `apps/cli/src/lib/manifest.ts:90-99`                       |
| K-D1  | Medium   | `@fennec/cli-api-contract` and `@orpc/client` are unused dependencies | `apps/cli/package.json`                                    |

---

## Build/Test Status

| Check     | Status | Details                                            |
| --------- | ------ | -------------------------------------------------- |
| Build     | PASS   | 1 warning (Next.js middleware deprecation)         |
| Tests     | PASS   | 217/217 passing across 20 test files               |
| Typecheck | FAIL   | 2 errors in `@fennec/utils` (missing vitest dep)   |
| Lint      | FAIL   | 2 packages missing eslint; 2 minor warnings in web |

---

## Recommended Fix Strategy

**Phase 1: Unblock the Core Loop** (Batches 1-3)
Fix the execution pipeline, security holes, and CLI auth. Without these, Fennec can't be used to develop Fennec.

**Phase 2: Correctness** (Batches 4-5)
Fix API server bugs and web frontend issues. These make the product usable.

**Phase 3: Robustness** (Batches 6-7)
Fill type gaps, remove dead code, clean up tech debt. These make the codebase maintainable.

Each batch is independently deployable. Within each batch, fixes are ordered by impact.
