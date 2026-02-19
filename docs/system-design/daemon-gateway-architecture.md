# ADR: Daemon Gateway Architecture

**Status**: Accepted / **Implemented** in `apps/gateway/`
**Date**: 2026-02-19
**Epic**: E40 — Daemon as Stateless Gateway

---

## Context and Problem

The current daemon (`@fennec/daemon`) is bundled as a single `.mjs` file and deployed **inside** each sandbox. The API server communicates with it via a Unix socket (`/tmp/fennec-daemon.sock`) using `writeToUnixSocket()`. This creates several problems:

1. **Tight coupling** — The daemon bundle must be installed into every sandbox on boot. A sandbox crash orphans the running agent process with no recovery path. Switching sandbox runtimes (Docker, E2B, Daytona) requires ensuring each runtime can host the Node.js daemon.

2. **No independent scaling** — Agent process management (spawning Claude CLI, buffering messages, retry logic) is coupled to the sandbox container lifecycle. You cannot scale agent execution independently of sandbox provisioning.

3. **Complex deployment** — The daemon is built via esbuild into a single `.mjs`, then written into the sandbox filesystem via `installDaemon()` (in `packages/sandbox/src/daemon.ts`). This means every sandbox boot must: create the daemon directory, write the bundle, write MCP config, start the daemon process, then probe the Unix socket until ready.

4. **No visibility** — The daemon runs inside the sandbox with no external health endpoint. If it hangs or crashes, the only signal is a timeout or missing heartbeat.

## Decision

Extract the daemon from inside the sandbox and run it as an **external gateway service**. The daemon gateway receives execution requests from the API server via HTTP, manages agent processes on the host (or a dedicated execution node), and streams results back via WebSocket.

Sandboxes become **pure execution environments**: writable filesystem + shell access. No daemon process, no IPC socket.

## Three-Tier Topology

```
┌──────────────┐     HTTP POST        ┌──────────────────┐     docker exec / E2B API
│              │  ────────────────►    │                  │  ──────────────────────►  ┌──────────────┐
│  API Server  │     /execute          │  Daemon Gateway  │     filesystem + shell    │   Sandbox    │
│  (port 8889) │  ◄────────────────    │  (port 8890)     │  ◄──────────────────────  │  (Docker/E2B)│
│              │     WebSocket         │                  │                           │              │
└──────────────┘     /ws/stream        └──────────────────┘                           └──────────────┘
                                              │
                                              │  spawns locally
                                              ▼
                                       ┌──────────────┐
                                       │  Claude CLI   │
                                       │  (child proc) │
                                       └──────────────┘
```

### Process Roles

| Process            | Responsibility                                                                              | Port |
| ------------------ | ------------------------------------------------------------------------------------------- | ---- |
| **API Server**     | Auth, DB, queue processing, turn processing, WebSocket broadcast to frontend                | 8889 |
| **Daemon Gateway** | Receives execution requests, spawns/manages Claude CLI processes, streams results back      | 8890 |
| **Sandbox**        | Provides writable filesystem at `/workspace`, git, node/python runtimes. No daemon, no IPC. | N/A  |

### Dev vs Prod Topology

- **Development**: Gateway runs on the host alongside the API server. Sandboxes are local Docker containers. The gateway uses `docker exec` to run commands in the sandbox filesystem.
- **Production**: Gateway runs as a sidecar or dedicated service per execution node. Sandboxes are E2B cloud instances. The gateway uses E2B API for filesystem access.

## Transport Design

### Execution Request: HTTP REST

The API server sends execution requests to the gateway via `POST /execute`. This replaces the current `writeToUnixSocket()` calls.

**Why HTTP REST (not Unix socket)**:

- Auditable — standard HTTP logs, headers, status codes
- Decoupled — gateway can run on a separate host
- Retryable — standard HTTP retry semantics with idempotency keys
- Observable — middleware for metrics, tracing, rate limiting

### Result Streaming: WebSocket

The gateway opens a persistent WebSocket connection to the API server at `/ws/gateway-stream` and pushes execution events as they arrive from the Claude CLI stdout. This replaces the current `POST /api/daemon-event` callback pattern.

**Why WebSocket (not HTTP callbacks)**:

- Low latency — no per-message HTTP overhead for streaming tokens
- Backpressure — WebSocket flow control prevents overwhelming the API server
- Connection reuse — single connection for all active executions
- Ordered delivery — messages arrive in order per connection

**Fallback**: If WebSocket connection drops, the gateway buffers messages and falls back to `POST /api/daemon-event` HTTP callbacks until the WebSocket reconnects. The existing daemon-event route is preserved as the fallback delivery mechanism.

## Current Call Sites to Replace

The following `writeToUnixSocket` call sites in the API server will be replaced by HTTP POST to the gateway:

### `apps/api/src/services/queue.ts`

1. **`sendToDaemon()` function (lines 640-693)** — Called from `executeTask()` at line 414. Sends a JSON message with `{ type: "claude", token, prompt, model, agent, sessionId, threadId, threadChatId, systemPrompt }` to the Unix socket. This becomes `POST http://gateway:8890/execute` with an `ExecutionRequest` body.

2. **`stopDaemonProcess()` function (lines 696-719)** — Exported function that sends `{ type: "stop", threadId, threadChatId, token }` to the Unix socket. This becomes `POST http://gateway:8890/stop` with a stop request body.

### `apps/api/src/services/turn-processor.ts`

3. **`executeTurn()` method (lines 283-302)** — Builds a JSON message with `{ type: "claude", token, prompt, model, agent, sessionId, threadId, threadChatId, permissionMode, systemPrompt, mcpConfigPath }` and sends it via `writeToUnixSocket()`. This becomes `POST http://gateway:8890/execute` with an `ExecutionRequest` body.

### Imports to Remove

Both `queue.ts` and `turn-processor.ts` import:

- `defaultUnixSocketPath` from `@fennec/daemon/shared`
- `writeToUnixSocket` from `@fennec/daemon/runtime`

These imports will be replaced by an HTTP client (e.g., `fetch`) targeting the gateway.

### `apps/api/src/routes/daemon-event.ts`

4. **`POST /daemon-event` route** — This route **stays** but its role changes. Currently, the daemon inside the sandbox POSTs agent messages to this route. In the new architecture, the gateway delivers messages here as a fallback when WebSocket is unavailable. The route's auth mechanism (X-Daemon-Token) and message processing logic remain unchanged.

## API Contract

### Execution Request

```
POST /execute
Content-Type: application/json
X-Gateway-Token: <shared secret>

{
  "requestId": "uuid",           // Idempotency key
  "threadId": "uuid",
  "turnId": "uuid" | null,       // For turn-based execution
  "taskId": "uuid" | null,       // For task-based execution
  "workspaceId": "uuid",
  "sandboxId": "string",         // Target sandbox identifier
  "sessionId": "string" | null,  // Claude session ID for resume
  "model": "sonnet" | "opus" | "haiku",
  "systemPrompt": "string",
  "userMessage": "string",
  "permissionMode": "allowAll" | "plan",
  "mcpConfig": { ... } | null,   // MCP server configuration
  "envVars": { ... },            // Environment variables for agent process
  "resumeSession": false         // Whether to resume existing session
}
```

### Execution Result Streaming Events

Events streamed over WebSocket (or POSTed as fallback):

| Event Type      | Description                                 | Key Fields                                                             |
| --------------- | ------------------------------------------- | ---------------------------------------------------------------------- |
| `turn_started`  | Agent process spawned, execution beginning  | `requestId`, `sessionId`, `processId`                                  |
| `text_delta`    | Incremental text output from agent          | `requestId`, `content`, `role` ("assistant" \| "tool_result")          |
| `tool_use`      | Agent invoked a tool                        | `requestId`, `toolName`, `toolInput`, `toolUseId`                      |
| `turn_complete` | Agent finished (success, error, or stopped) | `requestId`, `sessionId`, `result`, `costUsd`, `durationMs`, `isError` |
| `error`         | Fatal error during execution                | `requestId`, `errorCode`, `errorMessage`                               |

### Stop Request

```
POST /stop
Content-Type: application/json
X-Gateway-Token: <shared secret>

{
  "requestId": "uuid",
  "threadId": "uuid",
  "threadChatId": "uuid"
}
```

### Gateway Health

```
GET /health

{
  "status": "ok" | "degraded",
  "activeSessions": 3,
  "maxSessions": 10,
  "uptime": 3600,
  "version": "1"
}
```

### Error Codes

| Code                  | Description                                                                  |
| --------------------- | ---------------------------------------------------------------------------- |
| `SANDBOX_UNREACHABLE` | Cannot connect to target sandbox (docker exec fails, E2B API timeout)        |
| `AGENT_SPAWN_FAILED`  | Claude CLI failed to start (binary missing, invalid args, permission denied) |
| `SESSION_NOT_FOUND`   | Requested sessionId does not exist or has expired                            |
| `CAPACITY_EXCEEDED`   | Gateway at max concurrent sessions, caller should back off                   |

## What Moves to the Gateway

From the current `packages/daemon/src/daemon.ts` (`FennecDaemon` class):

| Current Daemon Responsibility             | Gateway?             | Notes                                 |
| ----------------------------------------- | -------------------- | ------------------------------------- |
| Unix socket server (`listenToUnixSocket`) | **Dead code**        | Replaced by HTTP server               |
| Message parsing (`DaemonMessageSchema`)   | **Dead code**        | Gateway uses `ExecutionRequest` type  |
| Process spawning (`spawnAgentProcess`)    | **Moves to gateway** | Core functionality preserved          |
| Agent adapter registry                    | **Moves to gateway** | Multi-agent support preserved         |
| Message buffering + batched delivery      | **Moves to gateway** | WebSocket replaces HTTP POST batching |
| Idle watchdog                             | **Moves to gateway** | Timeout logic preserved               |
| Process kill / stop handling              | **Moves to gateway** | Kill via process group preserved      |
| Retry backoff for API delivery            | **Moves to gateway** | Simplified with WebSocket             |

From `packages/sandbox/src/daemon.ts`:

| Current Sandbox Responsibility                 | Gateway?      | Notes                |
| ---------------------------------------------- | ------------- | -------------------- |
| `installDaemon()` — write bundle to sandbox    | **Dead code** | No daemon in sandbox |
| `startDaemon()` — launch daemon process        | **Dead code** | No daemon in sandbox |
| `waitForDaemonReady()` — probe Unix socket     | **Dead code** | No daemon in sandbox |
| `updateDaemonIfNeeded()` — hash check + update | **Dead code** | No daemon in sandbox |
| `sendMessageToDaemon()` — socat to socket      | **Dead code** | No daemon in sandbox |

## What the API Server No Longer Does

- **No Unix socket writes** — `writeToUnixSocket` calls in `queue.ts` and `turn-processor.ts` are replaced by `fetch()` to `http://gateway:8890/execute`
- **No daemon token in socket messages** — Auth moves to HTTP headers (`X-Gateway-Token`)
- **No `socketPath` config** — `QueueProcessorConfig.socketPath` and `TurnProcessorConfig.socketPath` are removed
- **No `@fennec/daemon/runtime` import** — API server no longer needs the daemon runtime module

## What the API Server Gains

- **Gateway HTTP client** — Simple `fetch()` wrapper with retry for `POST /execute` and `POST /stop`
- **Gateway health monitoring** — Periodic `GET /health` checks to detect gateway failures
- **WebSocket stream endpoint** — `ws://api-server:8889/ws/gateway-stream` for receiving execution events from the gateway

## Failure Modes

### 1. Sandbox Crash Mid-Execution

**Trigger**: Docker container crashes, E2B instance terminated, OOM kill.

**Detection**: Gateway's `docker exec` or E2B API call returns connection error or exit code.

**Recovery**:

1. Gateway detects the failure via process exit or command error
2. Gateway emits `turn_complete` event with `isError: true` and `errorCode: SANDBOX_UNREACHABLE`
3. API server marks the turn/task as failed
4. API server releases the execution context lock
5. For tasks: queue retry logic kicks in (up to 3 retries with exponential backoff)
6. For turns: turn processor retry logic kicks in (up to 3 retries)

### 2. Agent Process Crash (Claude CLI Exits Unexpectedly)

**Trigger**: Claude CLI segfault, API key expired, model overloaded, unexpected error.

**Detection**: Gateway detects child process exit with non-zero code.

**Recovery**:

- **Task execution**: 0 automatic restarts (deterministic failure). Gateway emits `error` event. API server's `queue.ts` handles retry at the task level.
- **Turn execution**: 1 automatic restart attempt with session resume (`resumeSession: true`). If the restart also fails, gateway emits `error` event and the turn processor handles retry.

**Rationale**: Task execution is expected to be idempotent (run from clean state). Turn execution is conversational and benefits from session resume to preserve context.

### 3. Gateway Crash

**Trigger**: Gateway process OOM, uncaught exception, host machine failure.

**Detection**: API server's periodic health check (`GET /health`) fails.

**Recovery**:

1. API server detects health check failure (3 consecutive failures = gateway down)
2. API server marks all in-flight turns and tasks as failed with error `GATEWAY_UNAVAILABLE`
3. API server stops dispatching new execution requests
4. When gateway restarts and health check succeeds, API server resumes dispatching
5. Failed turns/tasks are eligible for retry via existing retry logic in `queue.ts` and `turn-processor.ts`

**Data safety**: No data is lost because the API server (not the gateway) owns all persistent state (DB). The gateway is stateless — it holds only in-flight process state which is reconstructable.

### 4. Network Partition Between Gateway and Sandbox

**Trigger**: Network issues between gateway host and sandbox host/container.

**Detection**: Execution command times out (30s default).

**Recovery**:

1. Gateway's execution command (docker exec / E2B API) times out after 30 seconds
2. Gateway kills the local agent process (Claude CLI)
3. Gateway emits `error` event with `errorCode: SANDBOX_UNREACHABLE`
4. API server marks turn/task as failed
5. Standard retry logic applies

### 5. Gateway Overload

**Trigger**: More execution requests than the gateway can handle (max concurrent sessions exceeded).

**Detection**: Gateway returns HTTP 429 with `errorCode: CAPACITY_EXCEEDED`.

**Recovery**:

1. API server receives 429 response from `POST /execute`
2. API server requeues the turn/task with a backoff delay
3. Existing retry logic in `queue.ts` (lines 461-498) and `turn-processor.ts` (lines 319-351) handles the requeue with exponential delays

## Migration Plan

1. **E40-S02**: Implement the gateway service in `packages/daemon-gateway/` with HTTP server + process management
2. **E40-S03**: Strip daemon-related code from `packages/sandbox/` (remove `installDaemon`, `startDaemon`, etc.)
3. **E40-S04**: Implement agent process lifecycle in the gateway (spawn, monitor, kill, session resume)
4. **E40-S05**: Integration tests validating the full flow: API server -> gateway -> sandbox -> results
5. **Post-E40**: Remove Unix socket code from `@fennec/daemon/runtime`, remove `socketPath` from processor configs
