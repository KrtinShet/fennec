# Data Flow

> How data flows through the system from user input to agent output.
> Last updated: 2026-02-17

---

## Primary Flow: Turn-Based Execution

User sends a message in a thread → agent executes → results stream back in real time.

```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant WS as WebSocket (thread:<id>)
    participant API as Hono API (apps/api)
    participant DB as PostgreSQL
    participant SM as SandboxManager
    participant SB as Sandbox (E2B/Docker)
    participant D as Daemon
    participant AI as Agent CLI (Claude)

    U->>API: POST /api/threads/:id/dispatch {content}
    API->>API: handleUserMessage()
    alt Thread is working (agent busy)
        API->>DB: INSERT threadMessage (metadata.queued=true)
        API->>WS: broadcastMessageQueued()
        Note over API: Message waits until current turn completes
    else Thread is idle
        API->>DB: INSERT threadMessage
        API->>DB: INSERT threadTurn (status=pending)
        API->>API: transitionThreadStatus → "working"
        API->>WS: broadcastStatusChange("working")
        API->>API: turnProcessor.triggerImmediate()
    end

    Note over API: TurnProcessor polls every 2s for pending turns

    API->>DB: SELECT threadTurn WHERE status=pending<br/>FOR UPDATE SKIP LOCKED
    API->>DB: UPDATE threadTurn SET status=processing

    API->>SM: getOrCreateSandboxForThread()
    SM->>DB: SELECT thread FOR UPDATE (lock row)
    alt New sandbox needed
        SM->>SB: provider.getOrCreateSandbox()
        SB->>SB: Provision VM
        SM->>DB: UPDATE thread (sandboxId, sandboxStatus=booting)
        SM->>SB: setupSandboxOneTime() — git clone, branch, daemon install
        SM->>SB: setupSandboxEveryTime() — refresh credentials, MCP config
    else Existing sandbox
        SM->>SB: setupSandboxEveryTime()
    end
    SM->>DB: UPDATE thread (sandboxStatus=running)

    API->>API: compileContext() — build system prompt
    API->>SB: writeToUnixSocket(/tmp/fennec-daemon.sock)
    Note over API: Message: {type:"claude", prompt, model, sessionId, systemPrompt}

    D->>AI: Spawn: claude -p --output-format stream-json [--resume sessionId]

    loop Agent working
        AI->>D: Stdout (JSON lines)
        D->>D: Buffer messages (1s debounce)
        D->>API: POST /api/daemon-event {threadId, threadChatId, messages[]}
        API->>API: handleDaemonEvent()
        API->>DB: Dedup via SHA-256 hash
        API->>DB: INSERT threadMessages (batch)
        API->>DB: Capture sessionId from assistant messages
        API->>WS: broadcastAgentOutput() per message
    end

    AI->>D: "result" message (agent done)
    D->>API: POST /api/daemon-event (final batch)
    API->>DB: UPDATE threadTurn SET status=completed
    API->>API: onAgentTurnComplete()
    alt Queued messages exist
        API->>DB: Dequeue oldest message
        API->>DB: INSERT new threadTurn (status=pending)
        Note over API: Cycle repeats for queued message
    else No queued messages
        API->>API: transitionThreadStatus → "awaiting_input"
        API->>WS: broadcastTurnComplete()
    end
```

---

## Detailed Code Paths

### 1. Thread Creation

**Entry:** `apps/api/src/routes/thread.ts` — `POST /api/projects/:projectId/threads`
**Flow:**

1. Route validates input, inserts thread into DB (status: `active`)
2. Broadcasts thread creation via WebSocket (`user:<userId>` channel)
3. Thread is idle — no agent spawned until user sends first message

### 2. Message Dispatch

**Entry:** `apps/api/src/services/thread-status.ts` — `handleUserMessage()`
**Flow:**

1. Insert `threadMessage` into DB (role: `user`, source: `web`)
2. If thread status is `working` (agent busy):
   - Set `metadata.queued = true` on the message
   - Broadcast `messageQueued` to thread channel
   - Message will be dispatched when current turn completes
3. If thread status is `active` or `awaiting_input`:
   - Create `threadTurn` record (status: `pending`, linked to the prompt message)
   - Transition thread status → `working`
   - Call `turnProcessor.triggerImmediate()` to process immediately

### 3. Turn Processing

**Entry:** `apps/api/src/services/turn-processor.ts` — `TurnProcessor` class
**Trigger:** 2-second polling loop + immediate trigger on new turn creation
**Flow:**

1. `tick()` — Query all workspaces that have pending turns
2. `processWorkspace(workspaceId)` — Enforce concurrency (max 2 turns per workspace)
3. `claimTurns(workspaceId, limit)` — Atomic claim via `FOR UPDATE SKIP LOCKED`, only picks turns with `retryAfter <= NOW()`
4. `executeTurn(turn)`:
   - Resolve repository credentials (GitHub token)
   - `getOrCreateSandboxForThread()` — provision or resume sandbox
   - `compileContext()` — assemble dynamic system prompt (identity, persona, skills, knowledge, project context, thread context)
   - `writeToUnixSocket()` — send `DaemonMessageClaude` to daemon
5. On failure: `handleRetry()` — exponential backoff [3s, 10s, 30s], max 3 attempts. Auth errors fail immediately.

### 4. Sandbox Setup

**Entry:** `apps/api/src/services/sandbox-manager.ts` — `getOrCreateSandboxForThread()`
**Flow:**

1. Transaction with `FOR UPDATE` lock on thread row (prevents concurrent sandbox creation)
2. If `thread.sandboxId` exists → attempt to resume existing sandbox
3. If no sandbox or resume fails → provision new via `@fennec/sandbox` provider
4. `setupSandboxOneTime()` (new sandboxes):
   - `gitCloneRepo()` — blobless clone with branch creation (`fennec/<slug>`)
   - Configure git user identity
   - `installDaemon()` — copy bundled daemon `.mjs` to sandbox
   - `startDaemon()` + `waitForDaemonReady()` — daemon listens on Unix socket
5. `setupSandboxEveryTime()` (all sandboxes):
   - Refresh git credentials (`.git-credentials`)
   - Update agent config files
   - Write MCP config to `/home/user/.fennec/mcp.json`
   - Restart daemon if not running
6. Update thread: `sandboxId`, `sandboxProvider`, `sandboxStatus`, `daemonToken`

### 5. Context Compilation

**Entry:** `apps/api/src/services/context-compiler.ts` — `compileContext()`
**Flow:**

1. Build system prompt within token budget (default 8000 tokens, ~4 chars/token)
2. Priority-ordered sections:
   - Base identity (Fennec agent introduction)
   - Built-in skills (task proposal workflow with JSON schema)
   - Persona (15% of budget) — custom agent personality if configured
   - Skills (50% of budget) — workspace + project-level rules, instructions, templates
   - Knowledge (20% of budget) — project docs, then workspace docs
   - Project context (60% of remaining) — name, description, repositories
   - Thread context — title, active tasks, sprint info
3. Returns `{ systemPrompt, tokenEstimate }`

### 6. Daemon Execution

**Entry:** `packages/daemon/src/daemon.ts` — `FennecDaemon`
**Flow:**

1. Daemon receives `DaemonMessageClaude` on Unix socket
2. `runCommand()` — kills any existing process for same `threadChatId`
3. Spawns agent CLI: `claude -p --output-format stream-json [--resume sessionId] --model <model>`
   - Prompt piped to stdin
   - System prompt passed via `--system-prompt` flag
   - Permission mode: `--allowedTools` based on `permissionMode` (plan vs full)
4. Stdout parsed line-by-line into `ClaudeMessage` format
5. Messages added to buffer, flushed every 1s (debounced)
6. `flushMessageBuffer()` — groups messages by `threadChatId`, POSTs to `/api/daemon-event` with retry
7. Active process tracked with 15-min idle watchdog (no stdout = kill)

### 7. Daemon Event Processing

**Entry:** `apps/api/src/services/daemon-event.ts` — `handleDaemonEvent()`
**Flow:**

1. Authenticate via `X-Daemon-Token` header (matched against `thread.daemonToken`)
2. For each message in batch:
   - Compute SHA-256 dedup key: `hash(threadId + threadChatId + role + content)`
   - Skip if duplicate within 2-minute window
   - Insert as `threadMessage` (source: `cloud`, agentSessionId captured)
3. Update thread: `sessionId` (from assistant/user messages), `messageCount`, `lastMessagePreview`
4. On terminal events (`result`, `custom-stop`, `custom-error`):
   - Mark `threadTurn` as `completed` or `failed`
   - Call `onAgentTurnComplete()`
   - If `result` has `total_cost_usd`: `insertCostEvent()` to `costEvent` table
5. Sandbox status validation: prevent stale events from transitioning terminal states back to working

### 8. Turn Completion

**Entry:** `apps/api/src/services/thread-status.ts` — `onAgentTurnComplete()`
**Flow:**

1. Query for queued messages (`metadata.queued = true`, `metadata.dispatched != true`)
2. If queued message found:
   - Mark oldest as `dispatched`
   - Create new `threadTurn` (status: `pending`)
   - `turnProcessor.triggerImmediate()` — dispatches immediately
3. If no queued messages:
   - Transition thread status → `awaiting_input`
   - Broadcast `turnComplete` via WebSocket

---

## Secondary Flow: Task-Based Execution

Tasks execute asynchronously via the `ThreadQueueProcessor`, with dependency cascading.

```mermaid
sequenceDiagram
    participant U as User / Thread
    participant API as Hono API
    participant DB as PostgreSQL
    participant Q as ThreadQueueProcessor
    participant SM as SandboxManager
    participant D as Daemon

    U->>API: Create task (from thread proposal or manual)
    API->>DB: INSERT task (status=queued, dependencies=[])

    Note over Q: Queue processor polls every 2s

    Q->>DB: SELECT tasks WHERE status=queued<br/>AND all dependencies completed<br/>ORDER BY priority DESC, createdAt ASC<br/>FOR UPDATE SKIP LOCKED
    Q->>Q: Rate limit check (token bucket: 5/60s)
    Q->>DB: UPDATE task SET status=running

    Q->>DB: Lock thread (lockedBy=taskId, lockType=cloud)
    Q->>SM: getOrCreateSandboxForThread()
    Q->>Q: Build prompt from task title + description + AC
    Q->>D: writeToUnixSocket (threadChatId = taskId)

    Note over D: Same daemon flow as turn-based

    D->>API: POST /api/daemon-event (threadChatId = taskId)
    API->>API: handleDaemonEvent()
    Note over API: Non-UUID threadChatId → task execution path

    alt Task succeeded
        API->>DB: UPDATE task SET status=completed
        API->>API: cascadeFromCompletedTask()
        Note over API: Unblocks dependent tasks → they become eligible for queue
    else Task failed
        API->>API: handleFailedTask()
        API->>DB: UPDATE task (retryCount++, retryAfter, or status=failed)
    end

    Q->>DB: Release thread lock (lockedBy=null)
```

**Key differences from turn-based:**

- `threadChatId` is a task ID (not a UUID turn ID) — daemon-event uses this to distinguish execution paths
- Concurrency: max 3 tasks per workspace (vs 2 turns)
- Priority ordering: critical > high > medium > low, then by creation date
- Rate limiting: token bucket (5 tokens, refill every 60s per workspace)
- Retry: backoff [5s, 15s, 45s], max 3 attempts
- Dependency cascade: completing a task automatically makes dependent tasks eligible

---

## Real-Time Updates

**Entry:** `packages/realtime/src/channel-manager.ts` — `ChannelManager`
**WebSocket endpoint:** `/ws/*` (Hono WS adapter)

### Channels

| Channel                          | Purpose                            | Idle cleanup |
| -------------------------------- | ---------------------------------- | ------------ |
| `thread:<threadId>`              | Agent output, status, turns        | 30 min       |
| `sandbox:<sandboxId>:<provider>` | PTY terminal I/O                   | 5 min        |
| `user:<userId>`                  | Notifications, task/thread updates | Never        |

### Broadcast Functions

From `packages/realtime/src/channels/thread-channel.ts`:

- `broadcastAgentOutput(cm, threadId, content, messageType)` — Each agent message
- `broadcastStatusChange(cm, threadId, fromStatus, toStatus)` — Thread state transitions
- `broadcastTurnComplete(cm, threadId, sessionId, messageSummary)` — Turn finished
- `broadcastMessageQueued(cm, threadId, messageId, content)` — Message queued while agent busy

From `packages/realtime/src/channels/user-channel.ts`:

- `broadcastThreadUpdate(cm, userId, threadId, changes)` — Thread metadata changes
- `broadcastTaskUpdate(cm, userId, taskId, changes)` — Task status changes
- `broadcastNotification(cm, userId, notification)` — Generic notifications
- `broadcastToWorkspaceMembers(cm, db, workspaceId, event)` — Workspace-wide events
- `broadcastNewMessage(cm, userId, threadId, message)` — New message notification

From `packages/realtime/src/channels/sandbox-channel.ts`:

- PTY input/output/resize events for browser terminal

### Client

`apps/web/src/lib/websocket.ts` — `RealtimeConnectionImpl`:

- Factory: `createThreadConnection(threadId, token)`, `createUserConnection(token)`, `createSandboxConnection(sandboxId, provider, token)`
- Auto-reconnect with exponential backoff (1s–30s, max 10 attempts)
- Event subscription by type + wildcard (`*`)
- Ping/pong handling for keepalive

---

## Cost Tracking Flow

1. Agent CLI outputs `result` message with `total_cost_usd` in metadata
2. `handleDaemonEvent()` detects cost data in result messages
3. `insertCostEvent()` records to `costEvent` table:
   - Workspace, project, task, thread context
   - Model, input/output tokens, amount in USD
   - Metadata: duration, num_turns, subtype
4. Budget service checks workspace limits (daily/weekly/monthly)

---

## External Triggers

### GitHub Webhooks

`POST /api/webhooks/github` → validates signature → processes push, PR, issue events → can create threads with `source_type: "github-webhook"`

### MCP Tools (Agent-Side)

Agents inside sandboxes can call Fennec via MCP tools (`@fennec/mcp-server`):

- `fennec_send_message` — Send a message to the current thread
- `fennec_create_task` — Create a task in the current project
- `fennec_update_task` — Update task status/details
- `fennec_get_context` — Get workspace/project/thread context
- `fennec_list_tasks` — List tasks for the project
- `fennec_search_knowledge` — Search knowledge base

### CLI

`apps/cli` → REST calls to API server → creates threads, tasks, manages sessions

---

## Message Format

All agent output is normalized into `ClaudeMessage` format (defined in `packages/daemon/src/shared.ts`):

```typescript
type ClaudeMessage =
  | { type: "system"; subtype: "init"; session_id: string; tools: string[] }
  | { type: "assistant"; message: MessageParam; session_id: string }
  | { type: "user"; message: MessageParam; session_id: string }
  | {
      type: "result";
      subtype: "success";
      is_error: boolean;
      result: string;
      total_cost_usd?: number;
    }
  | { type: "result"; subtype: "error_max_turns" }
  | { type: "result"; subtype: "error_during_execution"; error: string }
  | { type: "custom-stop"; duration_ms: number }
  | { type: "custom-error"; duration_ms: number; error_info?: string };
```

Messages are batched into `DaemonEventAPIBody`:

```typescript
interface DaemonEventAPIBody {
  threadId: string;
  threadChatId: string; // turn ID (UUID) or task ID
  messages: ClaudeMessage[];
  timezone: string;
  messageId?: string;
}
```
