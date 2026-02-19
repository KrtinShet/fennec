# 04 — Agent System

> Daemon architecture, agent adapters, spawning & lifecycle, message buffering & delivery, MCP integration, session continuity.
> Primary sources: `packages/daemon/src/`, `apps/gateway/`

---

## 1. Supported Agents

| Agent        | CLI Tool                 | Config Dir            | Credential Type                   |
| ------------ | ------------------------ | --------------------- | --------------------------------- |
| `claudeCode` | `claude` (Anthropic CLI) | `~/.claude/`          | OAuth credentials JSON or API key |
| `gemini`     | Gemini CLI               | `~/.gemini/`          | API key via env var               |
| `codex`      | Codex CLI (OpenAI)       | `~/.codex/`           | OAuth JSON or API key             |
| `amp`        | Amp CLI                  | `~/.config/amp/`      | API key via env var               |
| `opencode`   | Opencode CLI             | `~/.config/opencode/` | API key via env var               |

All agents are registered via the adapter pattern in `packages/daemon/src/registry.ts`. Each adapter implements the `IAgentAdapter` interface (`packages/daemon/src/adapter.types.ts`), which provides `buildCommand()`, `parseOutput()`, `getEnvVars()`, `getConfigDir()`, and `getRequiredEnvVars()`.

---

## 2. Adapter Pattern

### `IAgentAdapter` Interface

```typescript
interface IAgentAdapter {
  // Introspection
  getAgentType(): AgentType;
  getCapabilities(): AgentCapabilities;
  getRequiredEnvVars(): string[];

  // Execution
  buildCommand(request: ExecutionRequest): string;
  parseOutput(line: string, state: ParseState): ExecutionEvent | null;
  onProcessKilled(executionContextId: string): Promise<void>;

  // Config
  getConfigDir(): string;
  getEnvVars(credentials: AgentCredentials): Record<string, string>;
}
```

### Capability Negotiation

Before spawning an agent, the protocol negotiates capabilities:

```typescript
interface AgentCapabilities {
  supportsSessionResume: boolean; // Agent can --resume a previous session
  supportsStreaming: boolean; // Agent outputs in stream-json format
  supportsMcpTools: boolean; // Agent accepts MCP tool configs
  supportsPermissionModes: boolean; // Agent supports plan/full permission modes
  maxContextTokens: number; // Agent's context window limit
}
```

### Adapter Inventory

| Adapter           | File                        | Status  | Notes                               |
| ----------------- | --------------------------- | ------- | ----------------------------------- |
| `ClaudeAdapter`   | `adapters/claude.ts`        | Built   | stream-json output, session resume  |
| `GeminiAdapter`   | `adapters/gemini.ts`        | Built   | Delta accumulation, proxy mode      |
| `CodexAdapter`    | `adapters/codex.ts`         | Built   | Non-standard output parsing         |
| `AmpAdapter`      | `adapters/amp.ts`           | Built   | Filters echoed messages             |
| `OpenCodeAdapter` | `adapters/opencode.ts`      | Built   | Custom line parser                  |
| `OpenAIAdapter`   | `adapters/openai-agents.ts` | Planned | OpenAI Agents SDK, streaming events |
| `CustomAdapter`   | `adapters/custom.ts`        | Planned | HTTP webhook to custom runner       |

### Agent-Specific Details

#### Claude Code (`ClaudeAdapter`) — `packages/daemon/src/adapters/claude.ts`

```bash
cat /tmp/fennec-prompt-{nanoid}.txt | claude -p \
  --model {model} \
  [--resume {sessionId}] \
  --verbose \
  --dangerously-skip-permissions \  # or --permission-mode plan --allowedTools ...
  --output-format stream-json \
  [--mcp-config {path}] \
  --append-system-prompt "$(cat /tmp/fennec-sysprompt-{nanoid}.txt)"
```

**Environment:**

- `ANTHROPIC_API_KEY` — from credentials file (`~/.claude/.credentials.json`) or env var fallback
- `BASH_MAX_TIMEOUT_MS` — from `FENNEC_BASH_TIMEOUT` env var (default 60000)

**Output parsing:** JSON lines directly (Claude outputs `stream-json` format natively)

#### Gemini (`GeminiAdapter`) — `packages/daemon/src/adapters/gemini.ts`

- Uses delta-accumulation parser state
- Proxied through server: `GOOGLE_GEMINI_BASE_URL` -> `/api/proxy/google`
- `GEMINI_API_KEY` set to the daemon token for proxy auth

#### Codex (`CodexAdapter`) — `packages/daemon/src/adapters/codex.ts`

- Parses non-standard output format into normalized message schema
- Supports credit proxy mode

#### Amp (`AmpAdapter`) — `packages/daemon/src/adapters/amp.ts`

- Filters out echoed user messages
- Uses `AMP_API_KEY` env var

#### Opencode (`OpenCodeAdapter`) — `packages/daemon/src/adapters/opencode.ts`

- Custom line parser
- Uses `OPENCODE_API_KEY` env var

---

## 3. Agent Configuration in Sandbox

File: `packages/sandbox/src/setup.ts` -> `updateAgentFiles()` (called by `setupSandboxEveryTime`)

Each agent gets its config files written to the sandbox:

| Agent      | Credentials File            | System Prompt File           | Extra Config                                           |
| ---------- | --------------------------- | ---------------------------- | ------------------------------------------------------ |
| claudeCode | `.claude/.credentials.json` | `.claude/CLAUDE.md`          | —                                                      |
| codex      | `.codex/auth.json`          | `.codex/AGENTS.md`           | `.codex/config.toml` (MCP config)                      |
| amp        | —                           | `.config/AGENTS.md`          | `.config/amp/settings.json`                            |
| opencode   | —                           | `.config/opencode/AGENTS.md` | `.config/opencode/opencode.json` + auto-approve plugin |
| gemini     | —                           | `.gemini/GEMINI.md`          | `.gemini/settings.json`                                |

---

## 4. Current Implementation (v2): Daemon-in-Sandbox

### 4.1 Daemon Architecture (`FennecDaemon` class)

File: `packages/daemon/src/daemon.ts`

The daemon is bundled as a single `.mjs` file via esbuild and deployed **inside** each sandbox. It communicates with the API server via a Unix socket (`/tmp/fennec-daemon.sock`) and delivers results back via HTTP POST to `/api/daemon-event`.

#### Key State

```typescript
class FennecDaemon {
  private activeProcesses: Map<string, ActiveProcessState>; // threadChatId -> state
  private messageBuffer: MessageBufferEntry[]; // Pending messages to flush
  private retryBackoff: RetryBackoff; // API retry state
  private agentFrontmatterReader: AgentFrontmatterReader; // Agent metadata
  private agentRegistry: AgentRegistry; // Adapter registry
}
```

#### `ActiveProcessState`

File: `packages/daemon/src/types.ts`

```typescript
type ActiveProcessState = {
  agent: AIAgent; // Which agent value (e.g. "claudeCode")
  agentType: AgentType; // Adapter key (e.g. "claude")
  threadId: string;
  threadChatId: string;
  token: string; // Auth token for API calls
  processId: number | null; // OS process ID
  sessionId: string | null; // Agent session ID (for continuity)
  startTime: number;
  stderr: string[]; // Last 20 stderr lines
  isWorking: boolean; // Agent has started producing output
  isStopping: boolean; // Stop requested
  isCompleted: boolean; // Result message received
  pollInterval: NodeJS.Timeout | null; // Process liveness polling
};
```

### 4.2 Unix Socket Communication

The daemon listens on a Unix socket at `/tmp/fennec-daemon.sock` (defined as `defaultUnixSocketPath` in `packages/daemon/src/shared.ts`). The `DaemonRuntime` class (`packages/daemon/src/runtime.ts`) creates the socket server and dispatches parsed messages to `FennecDaemon.handleUnixSocketMessage()`.

Messages sent TO the daemon (from the API server via sandbox) use `writeToUnixSocket()` from `@fennec/daemon/runtime` or `sendMessageToDaemon()` from `@fennec/sandbox` (which writes a JSON envelope to a temp file and pipes it via `socat`).

Message envelope format:

```json
{ "id": "msg-{timestamp}-{random}", "data": "{\"type\":\"claude\",...}" }
```

### 4.3 Agent Lifecycle

```mermaid
stateDiagram-v2
    [*] --> MessageReceived : Unix socket message
    MessageReceived --> KillExisting : Kill existing process
    KillExisting --> CreateState : Create ActiveProcessState
    CreateState --> SpawnProcess : spawnAgentProcess()
    SpawnProcess --> Running : CLI process spawned
    Running --> Running : stdout lines to messageBuffer
    Running --> Completed : result message received
    Running --> Error : Non-zero exit code
    Running --> Stopped : stop message received
    Running --> IdleTimeout : No output for 15 min
    Completed --> CleanUp : Remove from activeProcesses
    Error --> CleanUp : Send custom-error, remove
    Stopped --> CleanUp : Send custom-stop, remove
    IdleTimeout --> CleanUp : Kill process, send error result
    CleanUp --> [*]
```

### 4.4 Process Spawning — `spawnAgentProcess()`

File: `packages/daemon/src/daemon.ts`

1. Resolves agent type via adapter registry
2. Calls `adapter.buildCommand()` to get the CLI command string
3. Spawns via `runtime.spawnCommandLine()` -> `bash -lc <command>`
4. Sets up:
   - **Idle watchdog**: Kills process if no output for 15 minutes (configurable via `IDLE_TIMEOUT_MS`)
   - **stdout line handler**: Calls `adapter.parseOutput()`, buffers messages
   - **stderr handler**: Captures last 20 lines for error reporting
   - **close handler**: Sends error/success messages, cleans up

### 4.5 Idle Watchdog

Prevents runaway processes:

- Default timeout: 15 minutes
- Reset on any stdout/stderr output
- On timeout: sends error result message, kills process, flushes buffer
- Configurable via `IDLE_TIMEOUT_MS` env var

### 4.6 Process Cleanup

`killActiveProcess(threadChatId)`:

1. Send SIGKILL to process group (`process.kill(-pid, "SIGKILL")`)
2. Clear polling interval
3. Call `adapter.onProcessKilled()` for agent-specific cleanup (e.g., Claude fixes session logs, removes temp files)
4. Remove from `activeProcesses` map

---

## 5. Dual Execution Paths

The API server has two processors that feed work into the daemon:

### 5.1 Turn-Based (Conversational)

File: `apps/api/src/services/turn-processor.ts` — `TurnProcessor` class

- Polls for pending `threadTurn` records (2s interval, max 2 concurrent per workspace)
- Used for thread conversations: web chat follow-ups, CLI interactions
- Flow: pending turn -> provision sandbox via `getOrCreateSandboxForThread()` -> compile context via `compileContext()` -> send user message to daemon via `writeToUnixSocket()`
- Supports retry with backoff (3 retries: 3s, 10s, 30s)

### 5.2 Task-Based (Queue)

File: `apps/api/src/services/queue.ts` — `ThreadQueueProcessor` class

- Polls for queued `task` records (2s interval, max 3 concurrent, per-workspace rate limiting)
- Used for structured task execution with dependency cascade
- Flow: queued task -> provision sandbox -> build prompt from task title/description/acceptance criteria -> compile context -> send to daemon
- Token bucket rate limiter: 5 tokens per workspace, 1 token refill per minute

Both processors use the same sandbox provisioning (`getOrCreateSandboxForThread` in `apps/api/src/services/sandbox-manager.ts`) and daemon communication (`writeToUnixSocket` from `@fennec/daemon/runtime`).

---

## 6. Context Compilation

File: `apps/api/src/services/context-compiler.ts` — `compileContext()`

Builds a dynamic system prompt from:

- **Base identity**: "Your name is Fennec. You are an autonomous coding agent..."
- **Persona**: Custom persona or default, from `getPersona()` / `getDefaultPersona()`
- **Skills**: Resolved via `resolveSkills()` — includes built-in skills (task proposals, work management) and user-defined skills
- **Knowledge base**: Knowledge documents from the workspace/project
- **Project context**: Project, repository, thread, task, and sprint metadata

The compiled `systemPrompt` is sent to the daemon as a field in the daemon message and written to a temp file for the `--append-system-prompt` flag.

---

## 7. Message Buffering & Delivery

### 7.1 Buffer Strategy

1. Messages added to `messageBuffer` array
2. Debounced flush: 1 second delay (`messageFlushDelay`)
3. If flush is in progress, new messages queue for next flush
4. Messages grouped by `threadChatId` for independent delivery

### 7.2 `flushMessageBuffer()` Flow

1. Copy buffer, clear original
2. Group by `threadChatId`
3. For each group:
   - `processMessagesForSending()` — enrich messages with agent metadata colors
   - POST to `/api/daemon-event` with `{ messages, threadId, threadChatId, timezone }`
4. On failure: put unsent messages back in buffer, increment retry backoff

### 7.3 Retry Configuration

File: `packages/daemon/src/retry.ts`

```typescript
const DEFAULT_RETRY_CONFIG = {
  baseDelayMs: 1000,
  maxDelayMs: 60000,
  maxAttempts: 10,
  backoffMultiplier: 1.3,
  jitterFactor: 0.3,
};
```

Exponential backoff with jitter: `delay = min(base * 1.3^attempt, 60s) + random(0, delay*0.3)`

---

## 8. Session Continuity

When resuming a thread (follow-up message):

1. Server sends `sessionId` in the daemon message
2. `ClaudeAdapter.buildCommand()` checks if session log file exists
3. If found: `--resume {sessionId}` flag
4. If not found: falls back to `--continue` flag
5. `maybeFixLogsForSessionId()` — patches incomplete tool calls (adds error `tool_result` for any `tool_use` without a corresponding `tool_result`)

Session log files are at `~/.claude/projects/**/{sessionId}.jsonl`.

---

## 9. MCP Server Integration

File: `packages/mcp-server/src/`

The Fennec MCP server runs inside the sandbox and gives agents access to Fennec platform tools:

| Tool                      | File                        | Description                            |
| ------------------------- | --------------------------- | -------------------------------------- |
| `fennec_get_context`      | `tools/get-context.ts`      | Fetch workspace/project/thread context |
| `fennec_list_tasks`       | `tools/list-tasks.ts`       | List tasks in the current scope        |
| `fennec_create_task`      | `tools/create-task.ts`      | Create new tasks                       |
| `fennec_update_task`      | `tools/update-task.ts`      | Update task status/fields              |
| `fennec_send_message`     | `tools/send-message.ts`     | Send messages to thread                |
| `fennec_search_knowledge` | `tools/search-knowledge.ts` | Search the knowledge base              |

MCP config is generated by `buildMcpConfig()` in `packages/sandbox/src/mcp-config.ts` and written to `/home/user/.fennec/mcp.json` during sandbox setup. The config passes `FENNEC_TOKEN`, `FENNEC_API_URL`, `FENNEC_WORKSPACE_ID`, `FENNEC_PROJECT_ID`, and `FENNEC_THREAD_ID` as environment variables to the MCP server process.

The daemon receives `mcpConfigPath` in its constructor and passes it to agent adapters via `AgentSpawnOptions.mcpConfigPath`. Claude uses it as `--mcp-config {path}`.

---

## 10. Phase 12 Evolution (v3): Daemon as Stateless Gateway

> Status: **Accepted / Implemented** in `apps/gateway/`
> Date: 2026-02-19
> Epic: E40 — Daemon as Stateless Gateway

### 10.1 Problem with the In-Sandbox Daemon

1. **Tight coupling** — The daemon bundle must be installed into every sandbox on boot. A sandbox crash orphans the running agent process with no recovery path. Switching sandbox runtimes (Docker, E2B, Daytona) requires ensuring each runtime can host the Node.js daemon.

2. **No independent scaling** — Agent process management (spawning Claude CLI, buffering messages, retry logic) is coupled to the sandbox container lifecycle. You cannot scale agent execution independently of sandbox provisioning.

3. **Complex deployment** — The daemon is built via esbuild into a single `.mjs`, then written into the sandbox filesystem via `installDaemon()` (in `packages/sandbox/src/daemon.ts`). Every sandbox boot must: create the daemon directory, write the bundle, write MCP config, start the daemon process, then probe the Unix socket until ready.

4. **No visibility** — The daemon runs inside the sandbox with no external health endpoint. If it hangs or crashes, the only signal is a timeout or missing heartbeat.

### 10.2 Decision

Extract the daemon from inside the sandbox and run it as an **external gateway service**. The daemon gateway receives execution requests from the API server via HTTP, manages agent processes on the host (or a dedicated execution node), and streams results back via WebSocket.

Sandboxes become **pure execution environments**: writable filesystem + shell access. No daemon process, no IPC socket.

### 10.3 Three-Tier Topology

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

#### Process Roles

| Process            | Responsibility                                                                              | Port |
| ------------------ | ------------------------------------------------------------------------------------------- | ---- |
| **API Server**     | Auth, DB, queue processing, turn processing, WebSocket broadcast to frontend                | 8889 |
| **Daemon Gateway** | Receives execution requests, spawns/manages Claude CLI processes, streams results back      | 8890 |
| **Sandbox**        | Provides writable filesystem at `/workspace`, git, node/python runtimes. No daemon, no IPC. | N/A  |

#### Dev vs Prod Topology

- **Development**: Gateway runs on the host alongside the API server. Sandboxes are local Docker containers. The gateway uses `docker exec` to run commands in the sandbox filesystem.
- **Production**: Gateway runs as a sidecar or dedicated service per execution node. Sandboxes are E2B cloud instances. The gateway uses E2B API for filesystem access.

### 10.4 Transport Design

#### Execution Request: HTTP REST

The API server sends execution requests to the gateway via `POST /execute`. This replaces the current `writeToUnixSocket()` calls.

**Why HTTP REST (not Unix socket)**:

- Auditable — standard HTTP logs, headers, status codes
- Decoupled — gateway can run on a separate host
- Retryable — standard HTTP retry semantics with idempotency keys
- Observable — middleware for metrics, tracing, rate limiting

#### Result Streaming: WebSocket

The gateway opens a persistent WebSocket connection to the API server at `/ws/gateway-stream` and pushes execution events as they arrive from the Claude CLI stdout. This replaces the current `POST /api/daemon-event` callback pattern.

**Why WebSocket (not HTTP callbacks)**:

- Low latency — no per-message HTTP overhead for streaming tokens
- Backpressure — WebSocket flow control prevents overwhelming the API server
- Connection reuse — single connection for all active executions
- Ordered delivery — messages arrive in order per connection

**Fallback**: If WebSocket connection drops, the gateway buffers messages and falls back to `POST /api/daemon-event` HTTP callbacks until the WebSocket reconnects. The existing daemon-event route is preserved as the fallback delivery mechanism.

### 10.5 API Contract

#### Execution Request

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

#### Stop Request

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

#### Gateway Health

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

#### Execution Result Streaming Events

Events streamed over WebSocket (or POSTed as fallback):

| Event Type      | Description                                 | Key Fields                                                             |
| --------------- | ------------------------------------------- | ---------------------------------------------------------------------- |
| `turn_started`  | Agent process spawned, execution beginning  | `requestId`, `sessionId`, `processId`                                  |
| `text_delta`    | Incremental text output from agent          | `requestId`, `content`, `role` ("assistant" \| "tool_result")          |
| `tool_use`      | Agent invoked a tool                        | `requestId`, `toolName`, `toolInput`, `toolUseId`                      |
| `turn_complete` | Agent finished (success, error, or stopped) | `requestId`, `sessionId`, `result`, `costUsd`, `durationMs`, `isError` |
| `error`         | Fatal error during execution                | `requestId`, `errorCode`, `errorMessage`                               |

#### Error Codes

| Code                  | Description                                                                  |
| --------------------- | ---------------------------------------------------------------------------- |
| `SANDBOX_UNREACHABLE` | Cannot connect to target sandbox (docker exec fails, E2B API timeout)        |
| `AGENT_SPAWN_FAILED`  | Claude CLI failed to start (binary missing, invalid args, permission denied) |
| `SESSION_NOT_FOUND`   | Requested sessionId does not exist or has expired                            |
| `CAPACITY_EXCEEDED`   | Gateway at max concurrent sessions, caller should back off                   |

### 10.6 Agent-Agnostic Protocol

> Status: **Partially Implemented** (Phase 12 / E47 — Agent-Agnostic Protocol)
> The protocol schema, event types, and output normalizers for Claude, OpenAI, and Gemini are implemented
> in `packages/daemon/src/protocol/`. The runtime registry is defined in `packages/types/`.
> The stateless gateway architecture is implemented in `apps/gateway/`.

#### Protocol Specification

All agent runtimes (Claude CLI, Gemini CLI, OpenAI Agents SDK, custom runners) share a unified protocol. The Execution Engine communicates with any agent through this protocol, not through agent-specific command strings.

**Input format (AgentInput — implemented in `packages/types/`):**

```typescript
interface AgentInput {
  systemPrompt: string; // Compiled context
  messages: AgentMessage[]; // Conversation history
  tools: ToolDefinition[]; // Available tools
  config: AgentConfig; // Agent type + model + permissions
  sessionId?: string; // For resuming existing agent session
}

interface AgentConfig {
  model: string; // e.g. "claude-sonnet-4-6"
  temperature?: number;
  maxTokens?: number;
  permissionMode?: "allowAll" | "plan";
  mcpConfig?: Record<string, unknown> | null;
  envVars?: Record<string, string>;
}
```

**Gateway-level ExecutionRequest (target contract for the gateway HTTP API):**

```typescript
interface ExecutionRequest {
  executionContextId: string; // Links to execution_context table
  conversationId: string; // Which conversation this continues
  prompt: string; // User message or task description
  systemPrompt: string; // Compiled context (output of context pipeline)
  sessionId?: string; // For resuming existing agent session
  agentConfig: AgentConfig; // Agent type + model + permissions
  tools: ToolManifest[]; // MCP tools available to this agent
  budget: TokenBudget; // Max input/output tokens
  metadata: Record<string, string>; // Workspace/project/thread IDs for attribution
}

interface AgentConfig {
  agentType: "claude" | "gemini" | "codex" | "openai-agents" | "custom";
  model: string; // e.g. "claude-opus-4-6", "gpt-4o"
  permissionMode: "plan" | "full";
  customRunnerUrl?: string; // For "custom" agent type
}

interface TokenBudget {
  maxInputTokens: number;
  maxOutputTokens: number;
  hardStop: boolean; // Kill agent if over budget vs graceful stop
}
```

**Output events (ProtocolEvent — implemented in `packages/types/` and `packages/daemon/src/protocol/schema.ts`):**

All agent output is normalized into typed `ProtocolEvent` values before leaving the adapter layer. Each event carries a `protocolVersion` field for forward compatibility.

```typescript
type ProtocolEvent =
  | {
      type: "text_delta";
      protocolVersion: string;
      content: string;
      sessionId?: string;
    }
  | {
      type: "tool_use";
      protocolVersion: string;
      id: string;
      name: string;
      arguments: Record<string, unknown>;
      sessionId?: string;
    }
  | {
      type: "tool_result";
      protocolVersion: string;
      toolUseId: string;
      content: string;
      isError: boolean;
    }
  | {
      type: "error";
      protocolVersion: string;
      code: string;
      message: string;
      retryable: boolean;
    }
  | {
      type: "cost_report";
      protocolVersion: string;
      inputTokens: number;
      outputTokens: number;
      cacheReadTokens?: number;
      model: string;
    }
  | {
      type: "status_change";
      protocolVersion: string;
      fromStatus: string;
      toStatus: string;
      sessionId?: string;
    };
```

#### Output Normalizers

File: `packages/daemon/src/protocol/normalize.ts`

Convert each agent's raw streaming output into `ProtocolEvent[]`:

| Normalizer              | Agent Format                | Implemented |
| ----------------------- | --------------------------- | ----------- |
| `normalizeClaudeOutput` | Claude CLI `stream-json`    | Yes         |
| `normalizeOpenAISSE`    | OpenAI `data: {...}` SSE    | Yes         |
| `normalizeGeminiStream` | Gemini streaming JSON lines | Yes         |

#### Protocol Flow

```
ExecutionEngine -> POST /execute -> DaemonGateway
    DaemonGateway -> SSH exec / provider API -> Sandbox
        Sandbox runs: claude -p --output-format stream-json ...
        Sandbox stdout -> DaemonGateway stdout reader
    DaemonGateway -> adapter.parseOutput(line) -> ExecutionEvent
    DaemonGateway -> SSE stream -> ExecutionEngine
ExecutionEngine -> INSERT event_log -> pg NOTIFY execution_event
API Server <- pg LISTEN execution_event -> broadcastAgentOutput -> Browser
```

### 10.7 Call Sites to Replace

The following `writeToUnixSocket` call sites in the API server are replaced by HTTP POST to the gateway:

| Call Site                                           | Current Code                | Replacement                        |
| --------------------------------------------------- | --------------------------- | ---------------------------------- |
| `queue.ts` `sendToDaemon()` (lines 640-693)         | JSON message to Unix socket | `POST http://gateway:8890/execute` |
| `queue.ts` `stopDaemonProcess()` (lines 696-719)    | Stop message to Unix socket | `POST http://gateway:8890/stop`    |
| `turn-processor.ts` `executeTurn()` (lines 283-302) | JSON message to Unix socket | `POST http://gateway:8890/execute` |

Imports to remove: `defaultUnixSocketPath` from `@fennec/daemon/shared`, `writeToUnixSocket` from `@fennec/daemon/runtime`.

The `POST /daemon-event` route **stays** but its role changes: in the new architecture, the gateway delivers messages here as a fallback when WebSocket is unavailable. Auth mechanism (X-Daemon-Token) and message processing logic remain unchanged.

### 10.8 What Moves to the Gateway

From `packages/daemon/src/daemon.ts` (`FennecDaemon` class):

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

### 10.9 What the API Server Gains / Loses

**Removed:**

- `writeToUnixSocket` calls in `queue.ts` and `turn-processor.ts`
- Daemon token in socket messages — auth moves to HTTP headers (`X-Gateway-Token`)
- `socketPath` config — `QueueProcessorConfig.socketPath` and `TurnProcessorConfig.socketPath`
- `@fennec/daemon/runtime` import

**Added:**

- Gateway HTTP client — simple `fetch()` wrapper with retry for `POST /execute` and `POST /stop`
- Gateway health monitoring — periodic `GET /health` checks to detect gateway failures
- WebSocket stream endpoint — `ws://api-server:8889/ws/gateway-stream` for receiving execution events from the gateway

### 10.10 Failure Modes

#### Sandbox Crash Mid-Execution

**Trigger**: Docker container crashes, E2B instance terminated, OOM kill.

**Detection**: Gateway's `docker exec` or E2B API call returns connection error or exit code.

**Recovery**:

1. Gateway detects the failure via process exit or command error
2. Gateway emits `turn_complete` event with `isError: true` and `errorCode: SANDBOX_UNREACHABLE`
3. API server marks the turn/task as failed
4. API server releases the execution context lock
5. For tasks: queue retry logic kicks in (up to 3 retries with exponential backoff)
6. For turns: turn processor retry logic kicks in (up to 3 retries)

#### Agent Process Crash

**Trigger**: Claude CLI segfault, API key expired, model overloaded, unexpected error.

**Detection**: Gateway detects child process exit with non-zero code.

**Recovery**:

- **Task execution**: 0 automatic restarts (deterministic failure). Gateway emits `error` event. API server's `queue.ts` handles retry at the task level.
- **Turn execution**: 1 automatic restart attempt with session resume (`resumeSession: true`). If the restart also fails, gateway emits `error` event and the turn processor handles retry.

**Rationale**: Task execution is expected to be idempotent (run from clean state). Turn execution is conversational and benefits from session resume to preserve context.

#### Gateway Crash

**Trigger**: Gateway process OOM, uncaught exception, host machine failure.

**Detection**: API server's periodic health check (`GET /health`) fails.

**Recovery**:

1. API server detects health check failure (3 consecutive failures = gateway down)
2. API server marks all in-flight turns and tasks as failed with error `GATEWAY_UNAVAILABLE`
3. API server stops dispatching new execution requests
4. When gateway restarts and health check succeeds, API server resumes dispatching
5. Failed turns/tasks are eligible for retry via existing retry logic

**Data safety**: No data is lost because the API server (not the gateway) owns all persistent state (DB). The gateway is stateless — it holds only in-flight process state which is reconstructable.

#### Network Partition Between Gateway and Sandbox

**Trigger**: Network issues between gateway host and sandbox host/container.

**Detection**: Execution command times out (30s default).

**Recovery**:

1. Gateway's execution command (docker exec / E2B API) times out after 30 seconds
2. Gateway kills the local agent process (Claude CLI)
3. Gateway emits `error` event with `errorCode: SANDBOX_UNREACHABLE`
4. API server marks turn/task as failed
5. Standard retry logic applies

#### Gateway Overload

**Trigger**: More execution requests than the gateway can handle (max concurrent sessions exceeded).

**Detection**: Gateway returns HTTP 429 with `errorCode: CAPACITY_EXCEEDED`.

**Recovery**:

1. API server receives 429 response from `POST /execute`
2. API server requeues the turn/task with a backoff delay
3. Existing retry logic in `queue.ts` and `turn-processor.ts` handles the requeue with exponential delays

### 10.11 Migration Plan

1. **E40-S02**: Implement the gateway service in `packages/daemon-gateway/` with HTTP server + process management
2. **E40-S03**: Strip daemon-related code from `packages/sandbox/` (remove `installDaemon`, `startDaemon`, etc.)
3. **E40-S04**: Implement agent process lifecycle in the gateway (spawn, monitor, kill, session resume)
4. **E40-S05**: Integration tests validating the full flow: API server -> gateway -> sandbox -> results
5. **Post-E40**: Remove Unix socket code from `@fennec/daemon/runtime`, remove `socketPath` from processor configs
