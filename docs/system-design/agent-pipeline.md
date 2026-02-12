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

## Agent Lifecycle

```mermaid
stateDiagram-v2
    [*] --> MessageReceived: Unix socket message (type: "claude")
    MessageReceived --> KillExisting: Kill any existing process for threadChatId
    KillExisting --> CreateState: Create ActiveProcessState
    CreateState --> SpawnProcess: spawnAgentProcess()
    SpawnProcess --> Running: CLI process spawned
    Running --> Running: stdout lines → messageBuffer
    Running --> Completed: "result" message received
    Running --> Error: Non-zero exit code
    Running --> Stopped: "stop" message received
    Running --> IdleTimeout: No output for 15 min
    Completed --> CleanUp: Remove from activeProcesses
    Error --> CleanUp: Send custom-error, remove
    Stopped --> CleanUp: Send custom-stop, remove
    IdleTimeout --> CleanUp: Kill process, send error result
    CleanUp --> [*]
```

## Daemon Architecture (`TerragonDaemon` class)

### Key State

```typescript
class TerragonDaemon {
  private activeProcesses: Map<string, ActiveProcessState>; // threadChatId → state
  private messageBuffer: MessageBufferEntry[]; // Pending messages to flush
  private retryBackoff: RetryBackoff; // API retry state
  private featureFlags: FeatureFlags; // Runtime feature flags
  private agentFrontmatterReader: AgentFrontmatterReader; // Agent metadata
}
```

### `ActiveProcessState`

```typescript
type ActiveProcessState = {
  agent: AIAgent; // Which agent type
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

## Process Spawning

### `spawnAgentProcess()` (generic)

File: `packages/daemon/src/daemon.ts:491-613`

1. Builds command string (agent-specific)
2. Spawns via `runtime.spawnCommandLine()` → `bash -lc <command>`
3. Sets up:
   - **Idle watchdog**: Kills process if no output for 15 minutes (configurable via `IDLE_TIMEOUT_MS`)
   - **stdout line handler**: Parses JSON, buffers messages
   - **stderr handler**: Captures last 20 lines for error reporting
   - **close handler**: Sends error/success messages, cleans up

### Agent-Specific Commands

#### Claude Code (`claudeCommand()`)

File: `packages/daemon/src/claude.ts:177-244`

```bash
cat /tmp/claude-prompt-{nanoid}.txt | claude -p \
  --model {model} \
  [--resume {sessionId}] \
  --verbose \
  --dangerously-skip-permissions \  # or --permission-mode plan
  --output-format stream-json \
  [--mcp-config {path}] \
  --append-system-prompt "Your name is Terry..."
```

**Environment:**

- `ANTHROPIC_API_KEY` — from credentials file or fallback
- `BASH_MAX_TIMEOUT_MS=60000`
- If using credits: `ANTHROPIC_BASE_URL` → proxy through server

**Output parsing:** JSON lines directly (Claude outputs `stream-json` format natively)

#### Gemini (`geminiCommand()`)

File: `packages/daemon/src/gemini.ts`

- Uses delta-accumulation parser state (`createGeminiParserState()`)
- Proxied through server: `GOOGLE_GEMINI_BASE_URL` → `/api/proxy/google`
- `GEMINI_API_KEY` set to the daemon token for proxy auth

#### Codex (`codexCommand()`)

File: `packages/daemon/src/codex.ts`

- Parses non-standard output format into `ClaudeMessage` schema
- Supports credit proxy mode

#### Amp (`ampCommand()`)

File: `packages/daemon/src/amp.ts`

- Filters out echoed user messages
- Uses `AMP_API_KEY` env var

#### Opencode (`opencodeCommand()`)

File: `packages/daemon/src/opencode.ts`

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
   - `processMessagesForSending()` — enrich Claude messages with agent metadata colors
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
2. Claude: `--resume {sessionId}` flag
3. Daemon validates session log file exists in `~/.claude/projects/**/{sessionId}.jsonl`
4. If invalid, falls back to `--continue` flag
5. `maybeFixLogsForSessionId()` — patches incomplete tool calls (adds error tool_result for any tool_use without a corresponding tool_result)

## Agent Configuration in Sandbox

File: `packages/sandbox/src/setup.ts` → `updateAgentFiles()`

Each agent gets its config files written to the sandbox:

| Agent      | Credentials File            | System Prompt File           | Extra Config                                           |
| ---------- | --------------------------- | ---------------------------- | ------------------------------------------------------ |
| claudeCode | `.claude/.credentials.json` | `.claude/CLAUDE.md`          | —                                                      |
| codex      | `.codex/auth.json`          | `.codex/AGENTS.md`           | `.codex/config.toml` (MCP config)                      |
| amp        | —                           | `.config/AGENTS.md`          | `.config/amp/settings.json`                            |
| opencode   | —                           | `.config/opencode/AGENTS.md` | `.config/opencode/opencode.json` + auto-approve plugin |
| gemini     | —                           | `.gemini/GEMINI.md`          | `.gemini/settings.json`                                |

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
3. For Claude: fix session logs (`maybeFixLogsForSessionId`)
4. Remove from `activeProcesses` map

## MCP Server Integration

The daemon can be started with `--mcp-config-path` pointing to a JSON file that merges:

- Built-in "terry" MCP server (provides custom tools to the agent)
- User-configured MCP servers from the environment settings
