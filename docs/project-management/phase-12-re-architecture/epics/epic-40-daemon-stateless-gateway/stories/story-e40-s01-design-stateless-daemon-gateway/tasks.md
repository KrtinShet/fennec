# E40-S01 Task Breakdown

## T1. Write Architecture Decision Record

- [x] Create `docs/system-design/daemon-gateway-architecture.md`
- [x] Document the problem: daemon `.mjs` bundled inside sandbox creates tight coupling — sandbox crash orphans agent process, runtime switching requires rebuild
- [x] Document the solution: daemon gateway as a separate long-running service; sandboxes expose filesystem + shell only; gateway spawns Claude CLI locally against sandbox filesystem via mounted volume or SSH
- [x] Define the three-tier topology: `api-server` (port 8889) → `daemon-gateway` (port 8890) → `sandbox` (Docker/E2B)
- [x] Decision on transport: HTTP REST for execution requests (simple, auditable) + WebSocket for result streaming back to api-server
- [x] Decision on process co-location: in dev, gateway runs on host alongside api-server; in prod, gateway runs as sidecar per execution node

## T2. Design Execution Request API Contract

- [x] Define `ExecutionRequest` type: `{ requestId, threadId, taskId | turnId, workspaceId, sandboxId, sessionId?, model, systemPrompt, userMessage, mcpConfig, envVars, resumeSession: boolean }`
- [x] Define `ExecutionResult` streaming event types: `{ type: 'agent_message' | 'tool_use' | 'tool_result' | 'turn_complete' | 'error', requestId, payload }`
- [x] Define `GatewayHealthResponse`: `{ status: 'ok' | 'degraded', activeSessions, maxSessions, uptime }`
- [x] Define error codes: `SANDBOX_UNREACHABLE`, `AGENT_SPAWN_FAILED`, `SESSION_NOT_FOUND`, `CAPACITY_EXCEEDED`
- [x] Write types to `packages/types/src/gateway.types.ts` and export from `packages/types/src/index.ts`

## T3. Design Sandbox Environment Contract

- [x] Document what sandbox must provide: writable filesystem at `/workspace`, git installed, node/python runtime, `CLAUDE_CONFIG_DIR` env var set, no daemon process
- [x] Document what sandbox no longer provides: no `daemon.mjs`, no IPC socket at `/tmp/daemon.sock`, no `DAEMON_SECRET` env var
- [x] Define the gateway-to-sandbox connection mechanism: Docker exec for local Docker; E2B API exec for cloud sandboxes; no SSH needed for Docker dev workflow
- [x] Document env var surface: `GITHUB_TOKEN`, `REPO_URL`, `BRANCH`, custom user vars — all passed from gateway as process env, not from inside sandbox

## T4. Failure Mode Analysis

- [x] Document: sandbox crash mid-execution → gateway detects exit code, marks turn/task failed, releases session slot
- [x] Document: agent process crash (Claude CLI exits unexpectedly) → gateway restart policy: 0 automatic restarts for task execution (deterministic failure), 1 restart for turn execution with session resume
- [x] Document: gateway crash → api-server detects via health check failure, marks all in-flight turns/tasks as failed, triggers retry after gateway restart
- [x] Document: network partition between gateway and sandbox → execution timeout (30s default), agent process killed, failure reported
- [x] Document: gateway overload → `CAPACITY_EXCEEDED` response, api-server backs off with existing task retry logic in `queue.ts`

## T5. Validate Design Against Existing Code

- [x] Review `packages/daemon/src/index.ts` — identify which parts move to gateway (process spawning, message buffering, delivery) vs which become dead code (IPC socket server, deployment bundling)
- [x] Review `apps/api/src/services/queue.ts` — identify `writeToUnixSocket` calls (lines ~190-220) that become HTTP POST to gateway
- [x] Review `apps/api/src/services/turn-processor.ts` — same `writeToUnixSocket` calls to replace
- [x] Review `apps/api/src/routes/daemon-event.ts` — this route stays but becomes gateway callback target, not daemon push
- [x] Document exact API surface changes in the ADR: what the api-server no longer does (Unix socket writes) and what it gains (gateway HTTP client)

---

Total Estimate: 2 days
