# CLI, Harness Adapters & Session Sync Research

> Researcher: cli-researcher
> Date: 2026-02-16
> Scope: CLI commands, daemon adapters, session sync, harness selector, MCP/A2A

---

## 1. Current State

### 1.1 CLI (`apps/cli/`)

**Architecture**: Commander.js CLI, builds via tsup to ESM, binary name `fennec`.

**Dependencies**: `commander`, `@orpc/client`, `@orpc/contract`, `@fennec/cli-api-contract`.

**Config**: Stored at `~/.fennec/config.json` with fields: `apiEndpoint`, `token`, `userId`, `defaultWorkspaceId`, `defaultProjectId`. Default API endpoint: `http://localhost:8889/api`. Config file permissions: `0o600`, dir permissions: `0o700`.

**Existing Commands (6)**:

| Command            | Subcommands                     | Status                                                                                                            |
| ------------------ | ------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `fennec auth`      | `login`, `status`, `logout`     | Fully implemented. Supports `--token` (direct) and browser OAuth flow (opens `http://localhost:<port>/callback`). |
| `fennec workspace` | `list`, `switch`                | Implemented. `switch` sets `defaultWorkspaceId` and optionally `defaultProjectId`.                                |
| `fennec thread`    | `create`, `list`, `show`        | Implemented. `create` auto-detects git remote. `show` displays messages with `--full` option.                     |
| `fennec task`      | `list`                          | Implemented. Supports `--status`, `--thread`, `--project` filters.                                                |
| `fennec status`    | (none - top-level)              | Implemented. Shows workspace overview (active threads, running tasks, costs, recent threads).                     |
| `fennec session`   | `pull`, `push`, `status`, `end` | **Fully implemented** with lock/unlock, git clone/checkout, transcript sync, manifest management.                 |

**Session Sync (IMPLEMENTED):**

The session sync system is complete and functional:

- **Pull flow**: Validates thread access -> acquires lock via `POST /threads/:id/lock` -> fetches messages -> git clone/checkout to `~/.fennec/sessions/<threadId>/repo/` -> writes Claude Code `.jsonl` transcript to `~/.claude/projects/<hash>/<sessionId>.jsonl` -> writes manifest -> prints `claude --resume <sessionId>` instruction.
- **Push flow**: Detects manifest from cwd -> commits uncommitted changes (with prompt) -> `git push` -> reads local `.jsonl`, finds new entries since `pulledAt` -> `POST /threads/:id/messages/sync` -> `DELETE /threads/:id/lock` -> updates manifest.
- **Status**: Shows local state (uncommitted files, commits ahead, new transcript entries) + remote state (thread status, lock info with expiry warnings).
- **End**: Executes push + sets thread status (`awaiting_input` or `complete` with `--complete` flag) + marks manifest as ended.

**Manifest structure** (`~/.fennec/sessions/<threadId>/manifest.json`):

```typescript
{
  threadId, sessionId, branch, pulledAt,
  lastSyncedCommit, lastPushedAt?, apiEndpoint, repoPath, ended?
}
```

**Transcript handling**: Uses `computeProjectHash(repoPath)` (SHA-256, first 16 chars) to match Claude Code's project directory convention. Writes `.jsonl` files with `{type, role, content, timestamp}` entries.

**API Client**: Two clients exist:

1. `ApiClient` class (raw HTTP with retry/backoff, 3 retries, exponential backoff)
2. ORPC client via `@fennec/cli-api-contract` (typed, for future structured endpoints)

**CLI-API Contract** (`packages/cli-api-contract/`):
Defines typed contracts for: `auth.login/status/session`, `threads.list/create/show/getMessages`, `tasks.list/show`, `session.lock/unlock/status/pull/push/sync`, `dashboard.overview`. Currently the CLI uses raw `ApiClient` for most calls, not ORPC.

**Missing**: No `launch` command. No harness detection. No MCP server. No `fennec init` or `fennec config` commands.

### 1.2 Daemon Adapters (`packages/daemon/src/adapters/`)

**Architecture**: Plugin pattern via `IAgentAdapter` interface + `AgentRegistry` singleton.

**Adapter Interface** (`adapter.types.ts`):

```typescript
interface IAgentAdapter {
  readonly agentType: AgentType;
  buildCommand(options: AgentSpawnOptions): string | Promise<string>;
  parseOutput(line: string): Record<string, unknown> | null;
  getEnvVars(runtime: IDaemonRuntime): Record<string, string>;
  getConfigDir(): string;
  getRequiredEnvVars(): string[];
  onProcessKilled?(runtime, sessionId): void | Promise<void>;
}
```

**AgentType**: `"claude" | "gemini" | "codex" | "amp" | "opencode"`

**AgentSpawnOptions**: `{ runtime, prompt, sessionId, workDir?, envVars?, model, mcpConfigPath?, permissionMode? }`

**5 Adapters Registered**:

| Adapter             | Binary     | Command Pattern                                                                                                | Output Format        | Session Support                                                  | Config Dir            | Required Env        |
| ------------------- | ---------- | -------------------------------------------------------------------------------------------------------------- | -------------------- | ---------------------------------------------------------------- | --------------------- | ------------------- |
| **ClaudeAdapter**   | `claude`   | `cat prompt.txt \| claude -p --model X [--resume ID] --output-format stream-json --append-system-prompt "..."` | stream-json (native) | `--resume <sessionId>` or `--continue` (fallback if log missing) | `~/.claude/`          | `ANTHROPIC_API_KEY` |
| **GeminiAdapter**   | `gemini`   | `cat prompt.txt \| gemini -p --model X [--resume ID] --output-format stream-json`                              | stream-json          | `--resume <sessionId>`                                           | `~/.gemini/`          | `GOOGLE_API_KEY`    |
| **CodexAdapter**    | `codex`    | `codex exec --json [--model X] [--full-auto\|--sandbox read-only] "prompt"`                                    | JSONL (`--json`)     | None                                                             | `~/.codex/`           | `OPENAI_API_KEY`    |
| **AmpAdapter**      | `amp`      | `amp --execute --stream-json [--dangerously-allow-all] "prompt"`                                               | stream-json          | None                                                             | `~/.amp/`             | `AMP_API_KEY`       |
| **OpenCodeAdapter** | `opencode` | `opencode -q [--provider X] "prompt"`                                                                          | nd-JSON              | None                                                             | `~/.config/opencode/` | None                |

**Key Observations**:

- All adapters normalize output to `ClaudeMessage` format for the daemon pipeline
- Claude and Gemini support session resume; Codex, Amp, and OpenCode do not
- Claude adapter writes prompt to temp file (`/tmp/fennec-prompt-<nanoid>.txt`) and pipes via `cat`; Gemini does the same
- Codex, Amp, and OpenCode pass prompt directly as CLI argument (JSON-stringified)
- Permission modes: Claude uses `--dangerously-skip-permissions` vs `--permission-mode plan`; Codex uses `--full-auto` vs `--sandbox read-only`; Amp uses `--dangerously-allow-all` vs nothing; Gemini uses `--approval-mode yolo` vs `--approval-mode default`
- Claude adapter has special `onProcessKilled` that fixes broken tool_use/tool_result pairs in session logs
- The `getAnthropicApiKeyOrNull` helper checks `~/.claude/.credentials.json` first, then env var

**Registry** (`registry.ts`): All 5 adapters pre-registered in `createDefaultRegistry()`. Daemon uses `defaultRegistry` singleton.

**Daemon** (`daemon.ts`):

- Listens on Unix socket (`/tmp/fennec-daemon.sock`)
- `DaemonMessageSchema` supports: `claude` (spawn agent), `stop`, `kill`, `ping`
- `resolveAgentType()` maps `"claudeCode"` -> `"claude"` adapter (legacy naming)
- Spawns process via `runtime.spawnCommandLine`, parses stdout line-by-line via adapter's `parseOutput`
- Captures `session_id` from init events and stores on active process state
- Buffers messages, groups by `threadChatId`, debounced flush (1s) to API via `POST /api/daemon-event`
- Idle watchdog kills process after 15 min (configurable via `IDLE_TIMEOUT_MS`)
- Agent frontmatter reader enriches Task tool calls with agent color metadata

**Shared types** (`shared.ts`):

- `AIAgent`: `"claudeCode" | "gemini" | "codex" | "amp" | "opencode"` (note: `claudeCode` not `claude`)
- `DaemonEventAPIBody`: `{ threadId, threadChatId, messages: ClaudeMessage[], timezone }`
- `ClaudeMessage`: Union type with subtypes: `assistant`, `user`, `custom-stop`, `custom-error`, `result` (3 variants), `system`

### 1.3 Thread Schema & Status Management

**Thread table** (`packages/db/src/schema/thread.ts`):

- `agentType`: enum `["claude", "gemini", "codex", "amp", "opencode"]`
- `sessionId`: text (Claude Code session ID for `--resume`)
- `sandboxId`, `sandboxProvider`, `sandboxStatus`: sandbox lifecycle tracking
- `lockedBy`, `lockType` (`"local" | "cloud"`), `lockedAt`: session lock mechanism
- `status`: enum `["active", "working", "awaiting_input", "complete", "archived", "locked"]`
- `daemonToken`: text (auth token for daemon -> API communication)

**Thread Status Service** (`apps/api/src/services/thread-status.ts`):

- `transitionThreadStatus`: Updates status + broadcasts via WebSocket
- `onAgentTurnComplete`: Checks for queued messages -> auto-dispatches next or transitions to `awaiting_input`
- `handleUserMessage`: If thread is `working`, queues message (metadata.queued=true); otherwise creates turn + transitions to `working`
- `stopThread`: Sends stop to daemon via Unix socket, transitions to `awaiting_input`
- `completeThread`: Stops agent if running, transitions to `complete`
- `reopenThread`: Transitions from `complete` to `awaiting_input`

### 1.4 Harness Selector (Web UI)

**Component**: `apps/web/src/components/agent-harness-selector.tsx`

**Current harness options** (3):
| ID | Name | Description |
|----|------|-------------|
| `claude_code` | Claude Code | Anthropic CLI agent -- multi-file tasks, git integration |
| `codex` | Codex CLI | OpenAI code agent -- fast inline edits |
| `custom` | Custom Agent | Your own agent configuration |

**Missing from selector**: Gemini, Amp, OpenCode (all 3 exist as daemon adapters but not in the UI selector).

**UI Variants**: `cards` (full-width radio cards with icons/descriptions) and `compact` (popover dropdown).

**Settings integration**: Default harness stored in `WorkspaceSettings.defaultHarness` (localStorage). AgentHarnessSelector is rendered in the "AI & Agents" tab of settings page.

**Type alignment issue**: Web defines `AgentHarness = "claude_code" | "codex" | "custom"` but DB/daemon uses `"claude" | "gemini" | "codex" | "amp" | "opencode"`. The `claude_code` vs `claude` naming mismatch needs normalization.

### 1.5 MCP Server Configuration

**DB Schema** (`packages/db/src/schema/mcp-config.ts`):

- `mcpServer` table: `{ id, repositoryId, name, command, args, env, transport, createdAt, updatedAt }`
- These are MCP servers **configured for use by agents in sandboxes** (user-defined tool servers)
- Transport defaults to `"stdio"`

**API Service** (`apps/api/src/services/mcp-config.ts`):

- Full CRUD: `listMcpServers`, `createMcpServer`, `updateMcpServer`, `deleteMcpServer`
- Scoped per repository (repositoryId foreign key)

**Web UI**: `apps/web/src/components/settings/mcp-server-settings.tsx` exists for managing these.

**Architecture reference** (`docs/system-design/architecture-overview.md`):

- References a `fennec-mcp` server concept in the sandbox architecture diagram
- This is an **MCP server that runs inside the sandbox** to give the agent access to Fennec tools
- NOT a Fennec MCP server for local harness integration (that doesn't exist yet)

### 1.6 Session Sync Design Doc

**File**: `docs/plans/2026-02-14-session-sync-and-web-agent-interaction-design.md`
**Status**: Approved

Covers:

1. **Session continuity** via `--resume` flag (implemented in daemon + CLI)
2. **Web-based agent interaction** — WebSocket streaming, follow-up messages, terminal access (partially implemented via `@fennec/realtime` + thread-status service)
3. **CLI local session sync** — pull/push/status/end (fully implemented)
4. **Locking mechanism** — local/cloud locks (implemented in DB schema + thread-status service)
5. **Realtime server architecture** — Hono WebSocket adapter with channel rooms (implemented in `packages/realtime`)

### 1.7 A2A Protocol

- No A2A (Agent-to-Agent) protocol references found in the codebase
- No Google A2A, Anthropic agent protocol, or similar agent communication standards implemented
- The PRD does not reference A2A specifically
- Agent communication is all daemon -> API (via `POST /daemon-event`) and CLI -> API (via REST)

---

## 2. Gaps Analysis

### 2.1 `fennec launch <harness>` Command — Does NOT Exist

**What's needed**:

1. A new CLI command: `fennec launch <harness> [-- ...args]`
2. Harness binary detection (is `claude`/`codex`/`amp`/`gemini`/`opencode` on PATH?)
3. Fennec context preloading (workspace, project, thread info injected into the harness session)
4. Session tagging for sync back to cloud
5. Custom args passthrough to the underlying harness binary

**Relationship to existing `fennec session pull`**:

- `session pull` pulls a **specific thread** for local editing and instructs the user to run `claude --resume`
- `launch` would be more like `ollama launch` — start a fresh local harness session pre-loaded with Fennec context, optionally tied to a thread
- They could share infrastructure: `launch` could create a thread, acquire a lock, set up a session manifest, then exec the harness binary directly

### 2.2 Harness Detection — Not Implemented

No mechanism to detect which agent harness binaries are installed locally. The daemon adapters know the binary names (`claude`, `codex`, `amp`, `gemini`, `opencode`) and config dirs, but this info isn't exposed to the CLI.

**Needed**: A utility that:

- Checks `which <binary>` for each known harness
- Checks config directories for initialization (e.g., `~/.claude/` exists)
- Checks required env vars (e.g., `ANTHROPIC_API_KEY` is set)
- Returns installed/configured status for each harness

### 2.3 Session Tagging for Local Harness Sessions

Currently, when a user runs `fennec session pull` then manually runs `claude --resume`, the transcript is written to Claude's local `.jsonl` files. On `fennec session push`, the CLI reads these files and syncs them.

**Gap**: If `fennec launch claude` spawns Claude directly, there's no mechanism to:

1. Know which `sessionId` Claude will create (it's only in the stream-json output, not available when piping stdin)
2. Monitor the session in real-time for status updates
3. Auto-push on session end

**Possible approaches**:

- **Option A**: Use `--output-format stream-json` and parse `session_id` from init event, similar to daemon
- **Option B**: Watch Claude's `.jsonl` directory for new files created after launch
- **Option C**: Pre-create a sessionId and pass it with `--session-id` flag (if supported by the harness)

### 2.4 Fennec MCP Server for Local Harness Integration — Not Implemented

The architecture overview mentions `fennec-mcp` as a concept, but no implementation exists. This would be an MCP server that:

- Runs locally alongside the harness (e.g., as a stdio MCP server passed via `--mcp-config`)
- Exposes Fennec tools to the local harness: thread context, task list, project info, file attachments
- Enables bidirectional sync: harness can read Fennec state and write results back

**Existing foundation**: The `mcpServer` DB table + CRUD service manages user-defined MCP servers for sandboxed agents. A Fennec MCP server for local use would be a new package (e.g., `packages/mcp-server/`).

### 2.5 Agent Harness Selector Alignment

**Web UI**: Shows 3 options: `claude_code`, `codex`, `custom`
**DB/Daemon**: Supports 5 types: `claude`, `gemini`, `codex`, `amp`, `opencode`

Missing from UI: Gemini, Amp, OpenCode
Naming mismatch: `claude_code` (web) vs `claude` (daemon/DB)
Missing concept: `custom` in web has no daemon adapter equivalent

### 2.6 API Routes for Session Management

**Existing**:

- `POST /threads/:id/lock` — acquire lock
- `DELETE /threads/:id/lock` — release lock
- `GET /threads/:id` — thread info (used by `session pull`)
- `GET /threads/:id/messages` — messages (used by `session pull`)
- `POST /threads/:id/messages/sync` — upload local transcript entries

**Not found as dedicated route** (used by CLI directly):

- `GET /threads/:id/session` — referenced in design doc but CLI uses `GET /threads/:id` + `GET /threads/:id/messages` separately
- `POST /api/sessions` — no session creation endpoint (sessions are implicit via thread)

---

## 3. Recommendations

### 3.1 CLI Architecture for `fennec launch <harness>`

```
fennec launch <harness> [-- ...passthrough-args]
  Options:
    --thread <id>       Attach to existing thread (acquires lock, loads context)
    --project <id>      Create a new thread in this project
    --workspace <id>    Override default workspace
    --model <model>     Override default model
    --no-sync           Launch without Fennec integration (just run the binary)
    --mcp               Enable Fennec MCP server alongside harness
```

**Implementation flow**:

1. Detect harness binary on PATH (`which <binary>`)
2. Verify required credentials (env vars / config files)
3. If `--thread`: acquire lock, fetch context; if `--project`: create thread + acquire lock
4. Build command using existing adapter pattern (reuse `buildCommand` logic from daemon adapters)
5. Optionally start Fennec MCP server as background process
6. `execSync` or `spawn` the harness binary (not pipe — let user interact directly)
7. On exit: parse session files, sync transcript, release lock

**Key difference from daemon**: The daemon spawns headless agents with `--output-format stream-json`. `fennec launch` should spawn **interactive** agents with TTY passthrough. This means:

- Remove `-p` flag (non-interactive mode)
- Remove `--output-format stream-json` (would break TTY)
- Keep `--resume`, `--model`, `--mcp-config`, `--append-system-prompt`
- The session transcript can be synced **after** the harness exits by reading the `.jsonl` files

### 3.2 Harness Detection Utility

```typescript
// apps/cli/src/lib/harness.ts

interface HarnessInfo {
  id: string; // "claude" | "codex" | "amp" | "gemini" | "opencode"
  name: string; // "Claude Code" | "Codex CLI" | ...
  binary: string; // Binary name on PATH
  installed: boolean; // `which <binary>` succeeds
  configured: boolean; // Config dir exists AND required env vars present
  configDir: string; // From adapter.getConfigDir()
  requiredEnvVars: string[];
  version?: string; // Output of `<binary> --version`
}

function detectInstalledHarnesses(): HarnessInfo[];
```

**Reuse adapter metadata**: Extract `getConfigDir()` and `getRequiredEnvVars()` from daemon adapters into a shared harness registry that both the CLI and daemon can use. Currently this info is locked inside the daemon package.

**Proposed refactor**: Create `packages/harness-registry/` or add harness metadata to `packages/types/` so CLI can import it without depending on `@fennec/daemon`.

### 3.3 Session Tagging Strategy

For `fennec launch`:

1. **Pre-launch**: Create/fetch thread, acquire lock, write manifest
2. **Launch**: Spawn harness interactively (TTY passthrough)
3. **Post-launch** (on harness exit):
   - Scan `~/.claude/projects/` (or equivalent) for `.jsonl` files modified since launch
   - Parse `session_id` from the newest matching file
   - Update thread's `sessionId` in API
   - Sync new transcript entries via `POST /threads/:id/messages/sync`
   - Release lock
   - Offer: "Mark thread as awaiting_input?" / "Mark as complete?"

For `--resume` support: If the thread already has a `sessionId`, pass `--resume <sessionId>` to the harness (Claude/Gemini only).

### 3.4 MCP Server Design for Bidirectional Sync

**Package**: `packages/mcp-server/` (new)

**Transport**: stdio (launched alongside harness via `--mcp-config`)

**Tools exposed to harness**:

```
fennec_get_context     → Current workspace, project, thread info
fennec_list_threads    → List threads in current project
fennec_list_tasks      → List tasks, filtered by status/thread
fennec_get_thread      → Get thread details + recent messages
fennec_create_thread   → Create a new thread
fennec_send_message    → Post a message to a thread (triggers agent)
fennec_list_files      → List project files (from repo)
fennec_get_settings    → Get workspace settings (model, harness, budget)
fennec_update_status   → Update thread/task status
```

**Resources exposed**:

```
fennec://workspace/{id}     → Workspace metadata
fennec://project/{id}       → Project metadata + repos
fennec://thread/{id}        → Thread details + messages
fennec://task/{id}          → Task details
```

**Auth**: The MCP server inherits the Fennec CLI token from environment (`FENNEC_TOKEN` or reads `~/.fennec/config.json`).

**Integration with launch**:

```bash
fennec launch claude --mcp
# Internally generates /tmp/fennec-mcp-config-<id>.json:
# {
#   "mcpServers": {
#     "fennec": {
#       "command": "fennec",
#       "args": ["mcp-server", "--thread", "<threadId>"],
#       "env": { "FENNEC_TOKEN": "..." }
#     }
#   }
# }
# Then: claude --mcp-config /tmp/fennec-mcp-config-<id>.json ...
```

### 3.5 Harness Selector Alignment

**Recommended normalization**:

| Web UI ID  | DB agentType | Daemon AdapterType | Display Name      |
| ---------- | ------------ | ------------------ | ----------------- |
| `claude`   | `claude`     | `claude`           | Claude Code       |
| `gemini`   | `gemini`     | `gemini`           | Gemini CLI        |
| `codex`    | `codex`      | `codex`            | Codex CLI         |
| `amp`      | `amp`        | `amp`              | Amp (Sourcegraph) |
| `opencode` | `opencode`   | `opencode`         | OpenCode          |

- Rename `claude_code` -> `claude` in web UI
- Remove `custom` from web UI (or make it a separate concept — custom config on top of a real harness)
- Add Gemini, Amp, OpenCode to the `AgentHarnessSelector`
- Create shared harness metadata in `packages/types/` consumed by both web and CLI

---

## 4. File Reference Map

| Area                | Key Files                                                                |
| ------------------- | ------------------------------------------------------------------------ |
| CLI entry           | `apps/cli/src/index.ts`                                                  |
| CLI commands        | `apps/cli/src/commands/{auth,workspace,thread,task,status,session}.ts`   |
| CLI config          | `apps/cli/src/lib/config.ts` (~/.fennec/config.json)                     |
| CLI HTTP client     | `apps/cli/src/lib/client.ts` (ApiClient + ORPC)                          |
| CLI session sync    | `apps/cli/src/lib/{manifest,transcript,git}.ts`                          |
| CLI-API contract    | `packages/cli-api-contract/src/index.ts`                                 |
| Daemon entry        | `packages/daemon/src/daemon.ts`                                          |
| Adapter types       | `packages/daemon/src/adapter.types.ts`                                   |
| Adapter registry    | `packages/daemon/src/registry.ts`                                        |
| Claude adapter      | `packages/daemon/src/adapters/claude.ts`                                 |
| Gemini adapter      | `packages/daemon/src/adapters/gemini.ts`                                 |
| Codex adapter       | `packages/daemon/src/adapters/codex.ts`                                  |
| Amp adapter         | `packages/daemon/src/adapters/amp.ts`                                    |
| OpenCode adapter    | `packages/daemon/src/adapters/opencode.ts`                               |
| Claude helpers      | `packages/daemon/src/claude.ts` (API key, session log fixing)            |
| Shared types        | `packages/daemon/src/shared.ts`                                          |
| Thread schema       | `packages/db/src/schema/thread.ts`                                       |
| Thread status       | `apps/api/src/services/thread-status.ts`                                 |
| MCP config schema   | `packages/db/src/schema/mcp-config.ts`                                   |
| MCP config service  | `apps/api/src/services/mcp-config.ts`                                    |
| Harness selector    | `apps/web/src/components/agent-harness-selector.tsx`                     |
| Task types          | `apps/web/src/types/task.ts`                                             |
| Settings page       | `apps/web/src/app/(dashboard)/settings/page.tsx`                         |
| Session sync design | `docs/plans/2026-02-14-session-sync-and-web-agent-interaction-design.md` |

---

## 5. Complexity & Dependency Notes

### What's Built & Solid

- CLI session pull/push/status/end is complete and well-structured
- All 5 daemon adapters are functional with consistent interface
- Thread locking mechanism is implemented end-to-end
- Transcript sync pipeline works (CLI -> .jsonl -> API)
- `@fennec/cli-api-contract` is defined (though not fully used by CLI yet)

### What's Missing for Phase 10

1. **`fennec launch` command** — new CLI command, interactive harness spawning
2. **Harness detection** — binary detection + env var checks
3. **Harness metadata sharing** — extract adapter info from daemon for CLI use
4. **Fennec MCP server** — new package for local harness integration
5. **Harness selector alignment** — normalize naming across web/daemon/DB, add missing harnesses to UI
6. **Post-session sync automation** — auto-detect transcript on harness exit, sync without manual push

### Critical Dependencies

- `fennec launch` depends on harness detection
- MCP server depends on the CLI token/auth being available to the server process
- Post-session sync depends on knowing which `.jsonl` files the harness created (different per harness)
- Harness selector alignment is a cross-cutting change (web + API + types)
