# Data Flow

> How data flows through the system from user input to agent output.

## Primary Flow: User Creates Thread → Agent Executes → Results Stream Back

```mermaid
sequenceDiagram
    participant U as User (Browser)
    participant W as Web App (Next.js)
    participant DB as PostgreSQL
    participant PK as PartyKit (Broadcast)
    participant SB as Sandbox (E2B/Daytona)
    participant D as Daemon
    participant AI as Agent CLI (Claude/Gemini/etc)

    U->>W: Create thread (server action)
    W->>DB: INSERT thread (status: "queued")
    W->>PK: Broadcast: thread created
    PK->>U: WebSocket: new thread

    Note over W: Queue processor picks up thread

    W->>DB: UPDATE thread (status: "booting")
    W->>PK: Broadcast: status update
    W->>SB: Create/resume sandbox
    SB->>SB: Git clone repo (blobless)
    SB->>SB: Create branch
    SB->>SB: Install daemon
    SB->>SB: Run setup script
    SB->>D: Daemon starts (Unix socket)

    W->>DB: UPDATE thread (status: "working")
    W->>D: Send message via Unix socket
    D->>AI: Spawn agent CLI process

    loop Agent working
        AI->>D: Stdout (JSON lines)
        D->>D: Buffer messages (1s debounce)
        D->>W: POST /api/daemon-event (batched)
        W->>DB: Append messages to thread
        W->>PK: Broadcast: messages updated
        PK->>U: WebSocket: new messages
    end

    AI->>D: "result" message (agent done)
    D->>W: POST /api/daemon-event (final)
    W->>DB: UPDATE thread (status: "checkpointing")
    W->>SB: Git diff, commit, push
    W->>DB: UPDATE thread (status: "complete")
    W->>PK: Broadcast: thread complete
    PK->>U: WebSocket: done
```

## Detailed Code Paths

### 1. Thread Creation

**Entry:** `apps/www/src/server-actions/new-thread.ts`
**Flow:**

1. Server action validates user, checks subscription/credits
2. Calls `server-lib/new-thread-internal.ts` → inserts thread into DB
3. Thread status set to `"queued"`, queued messages stored
4. Broadcasts thread creation to user's PartyKit channel

### 2. Queue Processing

**Entry:** `apps/www/src/server-lib/process-queued-thread.ts`
**Trigger:** Called after thread creation, follow-up messages, or daemon event completion
**Flow:**

1. `getEligibleQueuedThreadChats()` checks:
   - Concurrency limit (max active threads per user/tier)
   - Sandbox creation rate limit
2. `atomicDequeueThreadChats()` — atomic DB update to prevent double-processing
3. Calls `startAgentMessage()` which triggers sandbox creation

### 3. Sandbox Creation & Setup

**Entry:** `packages/sandbox/src/sandbox.ts` → `getOrCreateSandbox()`
**Flow:**

1. `getSandboxProvider()` returns E2B/Daytona/Docker/Mock provider
2. Provider creates or resumes sandbox VM
3. `setupSandboxEveryTime()`:
   - Sets up git credentials (writes `.git-credentials`)
   - Updates agent config files (`.claude/`, `.codex/`, etc.)
   - Optionally updates daemon binary
   - Restarts daemon if not running
4. `setupSandboxOneTime()` (new sandboxes only):
   - `gitCloneRepo()` — blobless clone with branch
   - Configure git user
   - Create new branch (with unique suffix)
   - Install daemon (`packages/sandbox/src/daemon.ts` → `installDaemon()`)
   - Run `terragon-setup.sh` or custom setup script

### 4. Daemon Message Handling

**Entry:** `packages/daemon/src/daemon.ts` → `TerragonDaemon`
**Flow:**

1. Daemon listens on Unix socket `/tmp/terragon-daemon.sock`
2. Receives message types:
   - `"claude"` → spawn agent CLI
   - `"stop"` → kill specific process
   - `"kill"` → kill all processes and exit
   - `"ping"` → health check
3. `runCommand()` dispatches to agent-specific handler:
   - `runClaudeCodeCommand()` — pipes prompt to `claude -p --output-format stream-json`
   - `runGeminiCommand()` — spawns Gemini CLI
   - `runCodexCommand()` — spawns Codex CLI
   - `runAmpCommand()` — spawns Amp CLI
   - `runOpencodeCommand()` — spawns Opencode CLI
4. Agent stdout parsed into `ClaudeMessage` format (normalized across agents)
5. Messages buffered in `messageBuffer` (1s debounce)
6. Flushed to `/api/daemon-event` via HTTP POST with exponential backoff retry

### 5. Daemon Event Processing (Server Side)

**Entry:** `apps/www/src/app/api/daemon-event/route.ts`
**Flow:**

1. Authenticate via `X-Daemon-Token` header
2. Extract context usage from message metadata
3. Call `handleDaemonEvent()` (in `server-lib/handle-daemon-event.ts`)
4. Updates thread messages in DB
5. Handles status transitions (working → working-done → checkpointing)
6. Broadcasts updates via PartyKit
7. On completion: generates commit message, pushes branch, creates PR

### 6. Real-Time Updates to Browser

**Entry:** `packages/shared/src/broadcast-server.ts` → `publishBroadcastUserMessage()`
**Flow:**

1. Server publishes to PartyKit: `POST /parties/main/user:{userId}`
2. PartyKit broadcasts to all connected WebSocket clients for that user
3. Client receives `BroadcastUserMessage` with data about what changed:
   - `threadId` — specific thread updated
   - `messagesUpdated` — new agent messages
   - `threadStatusUpdated` — status change
   - `userSettings`, `userFlags`, `userCredentials`, `userCredits` — settings changed
4. Client invalidates/refetches relevant queries

### 7. Follow-Up Messages

**Entry:** `apps/www/src/server-actions/follow-up.ts`
**Flow:**

1. User sends follow-up message to existing thread
2. Message appended to `queued_messages` in thread/thread_chat
3. If agent is working: message sent to daemon via Unix socket (enqueued)
4. If agent is complete: thread re-queued, sandbox resumed
5. Session continuity maintained via `session_id`

### 8. Thread Stop

**Entry:** `apps/www/src/server-actions/stop-thread.ts`
**Flow:**

1. Server sends `"stop"` message to daemon via sandbox
2. Daemon kills the agent process
3. Daemon sends `"custom-stop"` message back to server
4. Thread transitions to stopping → complete

## Message Format

All agent output is normalized into `ClaudeMessage` format (defined in `packages/daemon/src/shared.ts`):

```typescript
type ClaudeMessage =
  | { type: "system"; subtype: "init"; session_id: string; tools: string[] }
  | { type: "assistant"; message: MessageParam; session_id: string }
  | { type: "user"; message: MessageParam; session_id: string }
  | { type: "result"; subtype: "success"; is_error: boolean; result: string }
  | { type: "result"; subtype: "error_max_turns" }
  | { type: "result"; subtype: "error_during_execution"; error: string }
  | { type: "custom-stop"; duration_ms: number }
  | { type: "custom-error"; duration_ms: number; error_info?: string };
```

## Data Flow for External Triggers

### GitHub Mentions

`/api/webhooks/github` → detects @terragon mention → creates thread with `source_type: "github-mention"`

### Slack Mentions

`/api/webhooks/slack` → detects @terragon mention → creates thread with `source_type: "slack-mention"`

### Automations (Cron/PR triggers)

`automations` table → `next_run_at` checked by cron → creates thread with `source_type: "automation"`

### CLI

`apps/cli` → `POST /api/cli/threads.create` (ORPC) → creates thread with `source_type: "cli"`
