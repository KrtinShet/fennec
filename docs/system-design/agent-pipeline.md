# Agent Pipeline

> How AI agents are spawned, configured, and managed inside sandboxes.
> Primary source: `packages/daemon/src/`

## Supported Agents

| Agent        | CLI Tool                 | Config Dir            | Credential Type                   |
| ------------ | ------------------------ | --------------------- | --------------------------------- |
| `claudeCode` | `claude` (Anthropic CLI) | `~/.claude/`          | OAuth credentials JSON or API key |
| `gemini`     | Gemini CLI               | `~/.gemini/`          | API key via env var               |
| `codex`      | Codex CLI (OpenAI)       | `~/.codex/`           | OAuth JSON or API key             |
| `amp`        | Amp CLI                  | `~/.config/amp/`      | API key via env var               |
| `opencode`   | Opencode CLI             | `~/.config/opencode/` | API key via env var               |

All agents are registered via the adapter pattern in `packages/daemon/src/registry.ts`. Each adapter implements the `IAgentAdapter` interface (`packages/daemon/src/adapter.types.ts`), which provides `buildCommand()`, `parseOutput()`, `getEnvVars()`, `getConfigDir()`, and `getRequiredEnvVars()`.

## Agent Lifecycle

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

## Daemon Architecture (`FennecDaemon` class)

File: `packages/daemon/src/daemon.ts`

### Key State

```typescript
class FennecDaemon {
  private activeProcesses: Map<string, ActiveProcessState>; // threadChatId → state
  private messageBuffer: MessageBufferEntry[]; // Pending messages to flush
  private retryBackoff: RetryBackoff; // API retry state
  private agentFrontmatterReader: AgentFrontmatterReader; // Agent metadata
  private agentRegistry: AgentRegistry; // Adapter registry
}
```

### `ActiveProcessState`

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

### Unix Socket Communication

The daemon listens on a Unix socket at `/tmp/fennec-daemon.sock` (defined as `defaultUnixSocketPath` in `packages/daemon/src/shared.ts`). The `DaemonRuntime` class (`packages/daemon/src/runtime.ts`) creates the socket server and dispatches parsed messages to `FennecDaemon.handleUnixSocketMessage()`.

Messages sent TO the daemon (from the API server via sandbox) use `writeToUnixSocket()` from `@fennec/daemon/runtime` or `sendMessageToDaemon()` from `@fennec/sandbox` (which writes a JSON envelope to a temp file and pipes it via `socat`).

## Dual Execution Paths

The API server has two processors that feed work into the daemon:

### Turn-Based (Conversational)

File: `apps/api/src/services/turn-processor.ts` — `TurnProcessor` class

- Polls for pending `threadTurn` records (2s interval, max 2 concurrent per workspace)
- Used for thread conversations: web chat follow-ups, CLI interactions
- Flow: pending turn → provision sandbox via `getOrCreateSandboxForThread()` → compile context via `compileContext()` → send user message to daemon via `writeToUnixSocket()`
- Supports retry with backoff (3 retries: 3s, 10s, 30s)

### Task-Based (Queue)

File: `apps/api/src/services/queue.ts` — `ThreadQueueProcessor` class

- Polls for queued `task` records (2s interval, max 3 concurrent, per-workspace rate limiting)
- Used for structured task execution with dependency cascade
- Flow: queued task → provision sandbox → build prompt from task title/description/acceptance criteria → compile context → send to daemon
- Token bucket rate limiter: 5 tokens per workspace, 1 token refill per minute

Both processors use the same sandbox provisioning (`getOrCreateSandboxForThread` in `apps/api/src/services/sandbox-manager.ts`) and daemon communication (`writeToUnixSocket` from `@fennec/daemon/runtime`).

## Context Compilation

File: `apps/api/src/services/context-compiler.ts` — `compileContext()`

Builds a dynamic system prompt from:

- **Base identity**: "Your name is Fennec. You are an autonomous coding agent..."
- **Persona**: Custom persona or default, from `getPersona()` / `getDefaultPersona()`
- **Skills**: Resolved via `resolveSkills()` — includes built-in skills (task proposals, work management) and user-defined skills
- **Knowledge base**: Knowledge documents from the workspace/project
- **Project context**: Project, repository, thread, task, and sprint metadata

The compiled `systemPrompt` is sent to the daemon as a field in the daemon message and written to a temp file for the `--append-system-prompt` flag.

## Process Spawning

### `spawnAgentProcess()` (generic)

File: `packages/daemon/src/daemon.ts`

1. Resolves agent type via adapter registry
2. Calls `adapter.buildCommand()` to get the CLI command string
3. Spawns via `runtime.spawnCommandLine()` → `bash -lc <command>`
4. Sets up:
   - **Idle watchdog**: Kills process if no output for 15 minutes (configurable via `IDLE_TIMEOUT_MS`)
   - **stdout line handler**: Calls `adapter.parseOutput()`, buffers messages
   - **stderr handler**: Captures last 20 lines for error reporting
   - **close handler**: Sends error/success messages, cleans up

### Agent-Specific Commands

#### Claude Code (`ClaudeAdapter`)

File: `packages/daemon/src/adapters/claude.ts`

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

#### Gemini (`GeminiAdapter`)

File: `packages/daemon/src/adapters/gemini.ts`

- Uses delta-accumulation parser state
- Proxied through server: `GOOGLE_GEMINI_BASE_URL` → `/api/proxy/google`
- `GEMINI_API_KEY` set to the daemon token for proxy auth

#### Codex (`CodexAdapter`)

File: `packages/daemon/src/adapters/codex.ts`

- Parses non-standard output format into normalized message schema
- Supports credit proxy mode

#### Amp (`AmpAdapter`)

File: `packages/daemon/src/adapters/amp.ts`

- Filters out echoed user messages
- Uses `AMP_API_KEY` env var

#### Opencode (`OpenCodeAdapter`)

File: `packages/daemon/src/adapters/opencode.ts`

- Custom line parser
- Uses `OPENCODE_API_KEY` env var

## Message Buffering & Delivery

### Buffer Strategy

1. Messages added to `messageBuffer` array
2. Debounced flush: 1 second delay (`messageFlushDelay`)
3. If flush is in progress, new messages queue for next flush
4. Messages grouped by `threadChatId` for independent delivery

### `flushMessageBuffer()` Flow

1. Copy buffer, clear original
2. Group by `threadChatId`
3. For each group:
   - `processMessagesForSending()` — enrich messages with agent metadata colors
   - POST to `/api/daemon-event` with `{ messages, threadId, threadChatId, timezone }`
4. On failure: put unsent messages back in buffer, increment retry backoff

### Retry Configuration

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

## Session Continuity

When resuming a thread (follow-up message):

1. Server sends `sessionId` in the daemon message
2. `ClaudeAdapter.buildCommand()` checks if session log file exists
3. If found: `--resume {sessionId}` flag
4. If not found: falls back to `--continue` flag
5. `maybeFixLogsForSessionId()` — patches incomplete tool calls (adds error `tool_result` for any `tool_use` without a corresponding `tool_result`)

Session log files are at `~/.claude/projects/**/{sessionId}.jsonl`.

## Agent Configuration in Sandbox

File: `packages/sandbox/src/setup.ts` → `updateAgentFiles()` (called by `setupSandboxEveryTime`)

Each agent gets its config files written to the sandbox:

| Agent      | Credentials File            | System Prompt File           | Extra Config                                           |
| ---------- | --------------------------- | ---------------------------- | ------------------------------------------------------ |
| claudeCode | `.claude/.credentials.json` | `.claude/CLAUDE.md`          | —                                                      |
| codex      | `.codex/auth.json`          | `.codex/AGENTS.md`           | `.codex/config.toml` (MCP config)                      |
| amp        | —                           | `.config/AGENTS.md`          | `.config/amp/settings.json`                            |
| opencode   | —                           | `.config/opencode/AGENTS.md` | `.config/opencode/opencode.json` + auto-approve plugin |
| gemini     | —                           | `.gemini/GEMINI.md`          | `.gemini/settings.json`                                |

## MCP Server Integration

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

## Idle Watchdog

Prevents runaway processes:

- Default timeout: 15 minutes
- Reset on any stdout/stderr output
- On timeout: sends error result message, kills process, flushes buffer
- Configurable via `IDLE_TIMEOUT_MS` env var

## Process Cleanup

`killActiveProcess(threadChatId)`:

1. Send SIGKILL to process group (`process.kill(-pid, "SIGKILL")`)
2. Clear polling interval
3. Call `adapter.onProcessKilled()` for agent-specific cleanup (e.g., Claude fixes session logs, removes temp files)
4. Remove from `activeProcesses` map

---

## v3: Agent-Agnostic Protocol

> Status: **Partially Implemented** (Phase 12 / E47 — Agent-Agnostic Protocol)
> The protocol schema, event types, and output normalizers for Claude, OpenAI, and Gemini are implemented
> in `packages/daemon/src/protocol/`. The runtime registry is defined in `packages/types/`.
> The stateless gateway architecture is implemented in `apps/gateway/`.

### Implementation Status

The protocol is implemented across two locations:

- **Type definitions**: `packages/types/` — `AgentConfig`, `AgentInput`, `AgentMessage`, `AgentCapabilities`, `ProtocolEvent`, `ToolCall`, `ToolDefinition` types, plus the `AGENT_PROTOCOL_VERSION` constant.
- **Zod schemas & normalizers**: `packages/daemon/src/protocol/` — Zod validation schemas (`schema.ts`), output normalizers for Claude, OpenAI, and Gemini streaming formats (`normalize.ts`), and a tool call router (`tool-router.ts`).
- **Gateway service**: `apps/gateway/` — HTTP server that receives `POST /execute` requests, spawns agent CLI processes, and streams results back.

### Protocol Specification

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

**Note**: The original `ExecutionRequest` design below is the target contract for the gateway's HTTP API. The `AgentInput` type above is the protocol-level abstraction used by normalizers and adapters.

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
  permissionMode: "plan" | "full"; // Controls tool access scope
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

**Output normalizers** (`packages/daemon/src/protocol/normalize.ts`) convert each agent's raw streaming output into `ProtocolEvent[]`:

| Normalizer              | Agent Format                | Implemented |
| ----------------------- | --------------------------- | ----------- |
| `normalizeClaudeOutput` | Claude CLI `stream-json`    | Yes         |
| `normalizeOpenAISSE`    | OpenAI `data: {...}` SSE    | Yes         |
| `normalizeGeminiStream` | Gemini streaming JSON lines | Yes         |

**Capability negotiation:**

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

### Adapter Pattern

Each agent runtime is wrapped by an adapter implementing `IAgentAdapter`:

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

Current adapters and planned adapters:

| Adapter           | File                        | Status  | Notes                               |
| ----------------- | --------------------------- | ------- | ----------------------------------- |
| `ClaudeAdapter`   | `adapters/claude.ts`        | Built   | stream-json output, session resume  |
| `GeminiAdapter`   | `adapters/gemini.ts`        | Built   | delta accumulation, proxy mode      |
| `CodexAdapter`    | `adapters/codex.ts`         | Built   | Non-standard output parsing         |
| `AmpAdapter`      | `adapters/amp.ts`           | Built   | Filters echoed messages             |
| `OpenCodeAdapter` | `adapters/opencode.ts`      | Built   | Custom line parser                  |
| `OpenAIAdapter`   | `adapters/openai-agents.ts` | Planned | OpenAI Agents SDK, streaming events |
| `CustomAdapter`   | `adapters/custom.ts`        | Planned | HTTP webhook to custom runner       |

### Daemon as Stateless Gateway

> Implemented in `apps/gateway/` — the gateway runs as a standalone Hono service on port 8890.

In v3, the daemon moves from an in-sandbox stateful process to an external stateless gateway service:

```
Execution Engine
    │
    │  POST /execute  {ExecutionRequest}
    ▼
Daemon Gateway Service (external, stateless)
    │
    ├── Resolves sandbox endpoint (SSH/API)
    ├── Writes agent config to sandbox via remote exec
    ├── Spawns agent process in sandbox via SSH or provider API
    ├── Streams stdout/stderr back via SSE or WebSocket
    │
    │  Emits: ExecutionEvent stream
    ▼
Execution Engine
    │
    ├── Writes events to event_log table (pg LISTEN/NOTIFY)
    ├── Updates execution_context status
    └── WebSocket push to browser
```

**Key properties of stateless gateway:**

- No in-memory process state — all state in PostgreSQL event_log
- Gateway instances are interchangeable (consistent hashing by sandboxId for affinity)
- Crash recovery: if gateway dies, Execution Engine re-dispatches to another instance
- The agent session in the sandbox is preserved (process keeps running in sandbox)
- Gateway reconnects to the running process via its PID file or process group

### Protocol Flow

```
ExecutionEngine → POST /execute → DaemonGateway
    DaemonGateway → SSH exec / provider API → Sandbox
        Sandbox runs: claude -p --output-format stream-json ...
        Sandbox stdout → DaemonGateway stdout reader
    DaemonGateway → adapter.parseOutput(line) → ExecutionEvent
    DaemonGateway → SSE stream → ExecutionEngine
ExecutionEngine → INSERT event_log → pg NOTIFY execution_event
API Server ← pg LISTEN execution_event → broadcastAgentOutput → Browser
```
