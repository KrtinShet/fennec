# 03 — Execution Pipeline

> End-to-end data flows from user input to agent output and back.
> Last updated: 2026-02-20

---

## Overview

Fennec has two execution paths that share the same sandbox, daemon, and event infrastructure:

1. **Turn-based (conversational)** — User sends a message in a thread, agent executes, results stream back in real time.
2. **Task-based (queue)** — Tasks execute asynchronously with priority ordering and dependency cascading.

---

## Primary Flow: Turn-Based Execution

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

1. Route validates input, inserts thread into DB (status: `active`)
2. Broadcasts thread creation via WebSocket (`user:<userId>` channel)
3. Thread is idle — no agent spawned until user sends first message

### 2. Message Dispatch

**Entry:** `apps/api/src/services/thread-status.ts` — `handleUserMessage()`

1. Insert `threadMessage` into DB (role: `user`, source: `web`)
2. If thread status is `working` (agent busy):
   - Set `metadata.queued = true` on the message
   - Broadcast `messageQueued` to thread channel
   - Message will be dispatched when current turn completes
3. If thread status is `active` or `awaiting_input`:
   - Create `threadTurn` record (status: `pending`, linked to the prompt message)
   - Transition thread status --> `working`
   - Call `turnProcessor.triggerImmediate()` to process immediately

### 3. Turn Processing

**Entry:** `apps/api/src/services/turn-processor.ts` — `TurnProcessor` class
**Trigger:** 2-second polling loop + immediate trigger on new turn creation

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

1. Transaction with `FOR UPDATE` lock on thread row (prevents concurrent sandbox creation)
2. If `thread.sandboxId` exists --> attempt to resume existing sandbox
3. If no sandbox or resume fails --> provision new via `@fennec/sandbox` provider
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

1. Query for queued messages (`metadata.queued = true`, `metadata.dispatched != true`)
2. If queued message found:
   - Mark oldest as `dispatched`
   - Create new `threadTurn` (status: `pending`)
   - `turnProcessor.triggerImmediate()` — dispatches immediately
3. If no queued messages:
   - Transition thread status --> `awaiting_input`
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

## Agent Message Protocol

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
- Auto-reconnect with exponential backoff (1s-30s, max 10 attempts)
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

`POST /api/webhooks/github` --> validates signature --> processes push, PR, issue events --> can create threads with `source_type: "github-webhook"`

### MCP Tools (Agent-Side)

Agents inside sandboxes can call Fennec via MCP tools (`@fennec/mcp-server`):

- `fennec_send_message` — Send a message to the current thread
- `fennec_create_task` — Create a task in the current project
- `fennec_update_task` — Update task status/details
- `fennec_get_context` — Get workspace/project/thread context
- `fennec_list_tasks` — List tasks for the project
- `fennec_search_knowledge` — Search knowledge base

### CLI

`apps/cli` --> REST calls to API server --> creates threads, tasks, manages sessions

---

## Phase 12 Evolution (v3): Event-Driven Data Flow

> Status: **Partially Implemented** (Phase 12 / E39 — Event-Driven Architecture)
> The pg LISTEN/NOTIFY event bus is implemented in `packages/realtime/src/pg-notify.ts` with
> `PgNotifyService`, `CompositeEventBus`, and typed `FennecEvent` catalog. The execution engine
> (`apps/execution/`) and worker (`apps/worker/`) use pg NOTIFY for dispatch.
> Full polling elimination and WebSocket push cache invalidation are in progress.

### PostgreSQL LISTEN/NOTIFY Event Channels

v3 eliminates all polling loops. Services communicate through PostgreSQL notification channels. When the API server writes a record, it fires a `pg_notify()` call. Downstream services listen on those channels and react immediately.

**Channel catalog:**

| Channel              | Fired by         | Listened by               | Trigger condition                              |
| -------------------- | ---------------- | ------------------------- | ---------------------------------------------- |
| `turn_created`       | API Server       | Execution Engine          | New `thread_turn` inserted with status=pending |
| `turn_retry`         | Execution Engine | Execution Engine          | Turn fails and is eligible for retry           |
| `task_queued`        | API Server       | Worker Process            | New task inserted with status=queued           |
| `task_unblocked`     | Worker Process   | Worker Process            | Task dependency resolved --> eligible to run   |
| `execution_complete` | Execution Engine | API Server, Worker        | ExecutionContext reaches terminal state        |
| `execution_event`    | Execution Engine | API Server (WebSocket)    | Streaming agent output events                  |
| `sandbox_lifecycle`  | Sandbox Manager  | Execution Engine          | Sandbox status transitions (booting-->running) |
| `cost_recorded`      | Worker Process   | API Server (budget check) | New cost_event inserted                        |
| `budget_exceeded`    | API Server       | Execution Engine          | Workspace spend limit hit                      |

### Event-Driven Turn Processing

**v2 (current):** `TurnProcessor` polls every 2s via `SELECT ... FOR UPDATE SKIP LOCKED`

**v3 (target):**

```
User sends message
    |
    v
POST /api/conversations/:id/dispatch
API Server:
  1. INSERT conversation_message (role=user)
  2. INSERT thread_turn (status=pending)
  3. UPDATE conversation status -> working
  4. SELECT pg_notify('turn_created', json_build_object(
       'turnId', turn.id,
       'conversationId', conversation.id,
       'workspaceId', workspace.id
     ))
    |
    v (no polling -- immediate push via pg notify)
    |
Execution Engine (LISTEN turn_created):
  1. Receive notification
  2. Check workspace concurrency (< 2 turns)
  3. Claim turn: UPDATE thread_turn SET status=processing
  4. Provision/resume sandbox
  5. Compile context (context pipeline)
  6. POST /execute to daemon gateway
  7. Stream ExecutionEvents -> INSERT event_log rows
  8. Each event_log INSERT fires SELECT pg_notify('execution_event', ...)
    |
    v
API Server (LISTEN execution_event):
  1. broadcastAgentOutput() -> WebSocket -> Browser
    |
    v (turn complete)
    |
Execution Engine (on turn_complete event):
  1. UPDATE thread_turn SET status=completed
  2. pg_notify('execution_complete', ...)
    |
    v
Worker Process (LISTEN execution_complete):
  1. Record cost attribution
  2. Check for queued messages -> pg_notify('turn_created') if found
  3. Transition conversation status -> awaiting_input if no queue
```

### Event-Driven Queue Processing

**v2 (current):** `ThreadQueueProcessor` polls every 2s via `SELECT ... FOR UPDATE SKIP LOCKED`

**v3 (target):**

```
Task created or dependency resolved
    |
    v
API Server / Worker:
  INSERT task (status=queued)  OR  UPDATE dependent_task.status = queued
  SELECT pg_notify('task_queued', json_build_object('taskId', id, ...))
    |
    v (immediate)
    |
Worker Process (LISTEN task_queued):
  1. Check workspace task concurrency and rate limits
  2. Claim task: UPDATE task SET status=running FOR UPDATE SKIP LOCKED
  3. Build task execution request
  4. POST to Execution Engine: POST /api/internal/execute-task
    |
    v
Execution Engine handles task the same as a conversation turn
(same sandbox provisioning, daemon gateway, event streaming)
    |
    v
On completion: Worker cascades to dependent tasks via pg_notify('task_unblocked')
```

### WebSocket Push Cache Invalidation

**v2 (current):** Frontend polls React Query caches on WebSocket events. Each event type triggers a full refetch.

**v3 (target):** WebSocket sends typed invalidation hints. Frontend invalidates only the affected cache keys.

```typescript
// v3 WebSocket event -- instead of full thread data, just invalidation signal
interface CacheInvalidationEvent {
  type: "cache_invalidation";
  targets: CacheInvalidationTarget[];
  timestamp: string;
}

interface CacheInvalidationTarget {
  queryKey: string[]; // e.g. ["threads", threadId]
  strategy: "invalidate" | "remove" | "optimistic_update";
  optimisticData?: unknown; // For optimistic updates without refetch
}
```

**Example invalidation signals:**

| Server event                  | Cache invalidation signal                             |
| ----------------------------- | ----------------------------------------------------- |
| `turn_complete`               | `invalidate(["threads", id, "messages"])`             |
| `task_status_changed`         | `invalidate(["tasks", id])` + `invalidate(["tasks"])` |
| `conversation_status_changed` | `optimistic_update(["threads", id], { status })`      |
| `new_thread_created`          | `invalidate(["threads"])`                             |
| `sprint_updated`              | `invalidate(["sprints", id])`                         |

### New v3 Execution Flow (end-to-end)

```
User message
    |
    v
API Server: write conversation_message, fire turn_created notify
    |
    v pg LISTEN/NOTIFY (no polling)
    |
Execution Engine: claim turn, provision sandbox
    |
    v
Context Pipeline (new package @fennec/context):
  Stage 1: Gather   -- collect raw context from all sources
  Stage 2: Rank     -- score and prioritize by relevance
  Stage 3: Compress -- summarize low-priority content
  Stage 4: Format   -- assemble into structured systemPrompt
  Stage 5: Budget   -- enforce token limits, truncate if needed
    |
    v
Daemon Gateway Service: POST /execute {ExecutionRequest}
    |
    v
Sandbox: agent CLI process (claude / gemini / openai-agents / custom)
    |
    v stream stdout
    |
Daemon Gateway: adapter.parseOutput() -> ExecutionEvent
    |
    v SSE stream back to Execution Engine
    |
Execution Engine: INSERT event_log + pg_notify('execution_event')
    |
    v
API Server: LISTEN execution_event -> broadcastAgentOutput -> WebSocket
    |
    v
Browser: receives agent_output WebSocket event
  -> No polling -- pure push
  -> cache_invalidation event triggers targeted React Query invalidation
```
