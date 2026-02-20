# Session Sync & Web Agent Interaction Design

> Date: 2026-02-14
> Status: Approved
> Scope: CLI local session sync, web-based agent interaction, sandbox terminal access

---

## Overview

Two features that make Fennec's agent execution interactive and portable:

1. **Web-Based Agent Interaction** — Chat with agents from the browser with streaming output, follow-up messages, and sandbox terminal access. Matches the Claude Code local experience.
2. **CLI Local Session Sync** — Pull a cloud session to your local machine, work with native Claude Code, push changes and transcript back to the cloud.

Both features depend on a foundational change: **session continuity** via Claude Code's `--resume` flag.

---

## 1. Session Continuity Model

Today the daemon spawns an agent with `cat prompt.txt | claude -p --output-format stream-json` — fire and forget. The agent exits after each turn with no memory of previous turns.

### The Change

Track `sessionId` per thread so every subsequent message continues the same conversation.

```
Message 1 (new thread):
  claude -p --output-format stream-json
  → agent outputs include session_id: "abc-123"
  → daemon captures it, POSTs to API
  → API stores sessionId on thread record

Message 2 (follow-up):
  claude -p --resume abc-123 --output-format stream-json
  → agent has full context from message 1
  → may output same or new session_id
  → API updates sessionId

Message N:
  claude -p --resume <latest-sessionId> --output-format stream-json
  → full conversation continuity
```

### DB Changes

Add to `thread` table:

```typescript
sessionId: text("session_id"); // Claude Code session ID for --resume
sandboxId: text("sandbox_id"); // Active sandbox instance ID
sandboxProvider: text("sandbox_provider"); // "e2b" | "docker" | "daytona"
```

### Daemon Change

Parse `session_id` from agent stream-json output, include in daemon-event POST.

### API Change

`POST /api/daemon-event` handler stores `sessionId` on thread when received.

---

## 2. Web-Based Agent Interaction (Conversational Turns)

### Architecture

```
┌─────────────────────────────────────────────────────────────┐
│  BROWSER (Thread View)                                       │
│                                                              │
│  ┌─────────────────────────────────────┐                    │
│  │ Chat Panel          │ Terminal Panel │                    │
│  │                     │ (xterm.js)     │                    │
│  │ [agent streaming..] │ $ ls -la       │                    │
│  │ [tool: Edit file]   │ $ npm test     │                    │
│  │ [tool: Bash cmd]    │                │                    │
│  │                     │                │                    │
│  │ ┌────────────────┐  │                │                    │
│  │ │ Send message   │  │                │                    │
│  │ └────────────────┘  │                │                    │
│  └──────────┬──────────┴────────┬───────┘                    │
│             │                   │                            │
│        WebSocket (chat)    WebSocket (PTY)                   │
└─────────────┬───────────────────┬────────────────────────────┘
              │                   │
              ▼                   ▼
┌─────────────────────────────────────────────────────────────┐
│  REALTIME SERVER (packages/realtime)                         │
│                                                              │
│  ┌──────────────────┐  ┌──────────────────────────────────┐ │
│  │ Thread Channel    │  │ Sandbox Channel                  │ │
│  │ room: thread:<id> │  │ room: sandbox:<id>:<provider>    │ │
│  │                   │  │                                  │ │
│  │ - Receives daemon │  │ - Manages PTY lifecycle          │ │
│  │   events from API │  │ - Proxies input/output           │ │
│  │ - Broadcasts to   │  │ - Extends sandbox timeout        │ │
│  │   connected       │  │   on activity                    │ │
│  │   clients         │  │                                  │ │
│  └──────────────────┘  └──────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

### Thread Status Machine

```
draft → queued → booting → working → awaiting_input → working → ... → complete/failed
                                          │                ▲
                                          │                │
                                     agent finishes    user sends
                                     its turn          follow-up
```

Key new state: `awaiting_input`. When the agent completes a turn, the thread moves to `awaiting_input` instead of `complete`. The user can send a follow-up message, which transitions back to `working` and spawns a new `claude --resume` process.

The thread only reaches `complete` when the user explicitly closes/marks it done.

### Message Queuing During Agent Turn

If the user types a message while the agent is mid-turn (status = `working`), the message is saved to DB with `status: "queued"`. When the agent's current turn finishes, the daemon-event handler checks for queued messages and immediately dispatches the next one — exactly like typing in Claude Code while it's working.

### WebSocket Event Types

Events streamed from daemon through API to browser:

- `system` — agent initialization info
- `assistant` — text output (streamed incrementally)
- `tool_use` — agent calling a tool (Edit, Bash, Read, etc.)
- `tool_result` — tool output
- `result` — final turn summary with `session_id`

### Terminal Panel (Sandbox Shell Access)

Lifted from Terragon's PartyKit pattern. A separate WebSocket channel connects to the sandbox's PTY:

- Browser sends: `sandbox-pty-connect`, `sandbox-pty-input`, `sandbox-pty-resize`
- Server sends: PTY output data, connection state updates
- Uses xterm.js in the browser for full terminal emulation
- Sandbox timeout extends on terminal activity

Both panels (chat + terminal) are side-by-side in the thread view.

---

## 3. CLI Local Session Sync (Session Checkout)

### Commands

```
fennec session pull <thread-id>   # Download session to local
fennec session status             # Show sync state of current session
fennec session push               # Sync local work back to cloud
fennec session end                # Push + mark thread as awaiting_input in cloud
```

### Pull Flow

```
fennec session pull <thread-id>
        │
        ▼
┌─────────────────────────────────────────────────────┐
│ 1. Acquire session lock                              │
│    POST /api/threads/<id>/lock                       │
│    → Sets thread.lockedBy = userId                   │
│    → Sets thread.lockType = "local"                  │
│    → Prevents cloud agent from running on thread     │
│    → Fails if agent is currently working             │
└────────────┬────────────────────────────────────────┘
             │
             ▼
┌─────────────────────────────────────────────────────┐
│ 2. Fetch session metadata from API                   │
│    GET /api/threads/<id>/session                     │
│    Response:                                         │
│    {                                                 │
│      threadId, sessionId, repositoryUrl,             │
│      branch: "fennec/<thread-slug>",                 │
│      messages: [...],                                │
│      agentConfig: { model, agent, systemPrompt,      │
│                     mcpConfig }                      │
│    }                                                 │
└────────────┬────────────────────────────────────────┘
             │
             ▼
┌─────────────────────────────────────────────────────┐
│ 3. Set up local workspace                            │
│    a. Clone repo (or fetch + checkout branch)        │
│       into ~/.fennec/sessions/<thread-id>/repo/      │
│                                                      │
│    b. Download Claude Code transcript                 │
│       Write .jsonl to ~/.claude/projects/             │
│       <project-hash>/<session-id>.jsonl              │
│                                                      │
│    c. Write session manifest                          │
│       ~/.fennec/sessions/<thread-id>/manifest.json   │
│       { threadId, sessionId, branch, pulledAt,       │
│         lastSyncedCommit, apiEndpoint }              │
└────────────┬────────────────────────────────────────┘
             │
             ▼
┌─────────────────────────────────────────────────────┐
│ 4. Print instructions                                │
│    cd ~/.fennec/sessions/<id>/repo                   │
│    claude --resume <session-id>                      │
└─────────────────────────────────────────────────────┘
```

### Push Flow

```
fennec session push
        │
        ▼
┌─────────────────────────────────────────────────────┐
│ 1. Read local manifest                               │
│    Determine what changed since pull                 │
└────────────┬────────────────────────────────────────┘
             │
             ▼
┌─────────────────────────────────────────────────────┐
│ 2. Sync git changes                                  │
│    a. Prompt to commit uncommitted work              │
│    b. git push origin fennec/<slug>                  │
│    → Sandbox picks up new commits on next boot       │
└────────────┬────────────────────────────────────────┘
             │
             ▼
┌─────────────────────────────────────────────────────┐
│ 3. Sync transcript                                   │
│    a. Read local .jsonl, find new entries             │
│    b. POST /api/threads/<id>/messages/sync           │
│       Body: { messages: [...], sessionId,            │
│               commitSha }                            │
│    → API stores as threadMessages (source: "local")  │
│    → WebSocket broadcasts to connected clients       │
└────────────┬────────────────────────────────────────┘
             │
             ▼
┌─────────────────────────────────────────────────────┐
│ 4. Release lock                                      │
│    DELETE /api/threads/<id>/lock                      │
└─────────────────────────────────────────────────────┘
```

### Locking Mechanism

Prevents local user and cloud agent from conflicting on same thread.

```
thread table additions:
  lockedBy:   userId | null
  lockType:   "local" | "cloud" | null
  lockedAt:   timestamp | null
```

Rules:

- `pull` acquires a `local` lock. Fails if thread status is `working` or `booting`.
- Cloud queue processor acquires a `cloud` lock when dispatching to daemon. Fails if `lockedBy` is set.
- `push` releases the lock.
- Stale lock timeout: 24 hours with no push → lock auto-expires.
- `fennec session status` shows lock state and warnings.

### Edge Cases

- **Pull while already pulled**: Detects existing manifest, asks to re-pull (discards unsynced changes).
- **Push with merge conflicts**: Git push fails, CLI suggests `git pull --rebase`.
- **Stale lock**: 24h auto-expiry. CLI warns on next `fennec session status`.
- **Multiple sessions**: Each in `~/.fennec/sessions/<thread-id>/`.
- **Session ID mismatch**: If user runs `claude --continue` instead of `--resume`, push detects new .jsonl file and syncs it.

### Local Directory Structure

```
~/.fennec/
├── config.json              # API endpoint, auth token
└── sessions/
    └── <thread-id>/
        ├── manifest.json    # Session metadata, sync state
        └── repo/            # Git clone of the thread's branch
```

---

## 4. API Endpoints

### Session Management (CLI sync)

```
POST   /api/threads/:id/lock              # Acquire session lock
DELETE /api/threads/:id/lock              # Release session lock
GET    /api/threads/:id/session           # Fetch full session data for pull
POST   /api/threads/:id/messages/sync     # Upload local transcript entries
```

### Agent Execution (web interaction)

```
POST   /api/daemon-event                  # Receive buffered agent output from daemon
POST   /api/threads/:id/dispatch          # Queue a message for agent execution
```

### Sandbox Terminal

```
POST   /api/sandbox/:id/keepalive         # Extend sandbox timeout on terminal activity
GET    /api/sandbox/:id/env               # Fetch env vars for PTY session
```

---

## 5. DB Schema Changes

### Thread table additions

```typescript
// Session continuity
sessionId:       text("session_id"),
sandboxId:       text("sandbox_id"),
sandboxProvider: text("sandbox_provider"),

// Session locking
lockedBy:        uuid("locked_by").references(() => user.id),
lockType:        text("lock_type"),             // "local" | "cloud" | null
lockedAt:        timestamp("locked_at", { withTimezone: true }),

// Status expansion — new values
// Existing: "draft" | "queued" | "booting" | "working" | "complete" | "failed"
// New:      "awaiting_input" | "locked"
```

### New `sessionSync` table

```typescript
export const sessionSync = pgTable(
  "session_sync",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    threadId: uuid("thread_id")
      .notNull()
      .references(() => thread.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id),
    direction: text("direction").notNull(), // "pull" | "push"
    sessionId: text("session_id"),
    commitSha: text("commit_sha"),
    messageCount: integer("message_count"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    threadIdx: index("session_sync_thread_idx").on(table.threadId),
  }),
);
```

### ThreadMessage table additions

```typescript
source:          text("source").notNull().default("web"),
// "web" | "cloud" | "local" | "system"

agentSessionId:  text("agent_session_id"),
```

---

## 6. Realtime Server Architecture (`packages/realtime`)

### Decision: Hono WebSocket Adapter

Run WebSocket rooms inside the Hono API server using `hono/ws` rather than a separate PartyKit deployment. Reasons:

- One fewer service to deploy
- Shared auth middleware
- Direct DB access for storing messages as they stream
- PartyKit can be added later for horizontal scaling

### Package Structure

```
packages/realtime/src/
├── index.ts                    # Public API: createRealtimeHandler()
├── types.ts                    # Channel types, event schemas
├── channel-manager.ts          # Room/channel lifecycle
├── channels/
│   ├── thread-channel.ts       # Agent chat streaming
│   ├── sandbox-channel.ts      # PTY terminal proxy
│   └── user-channel.ts         # User-level notifications
└── adapters/
    ├── hono.ts                 # Hono WebSocket upgrade handler
    └── partykit.ts             # Future: PartyKit adapter for scale
```

### Integration with API Server

```typescript
// apps/api/src/index.ts
import { createRealtimeHandler } from "@fennec/realtime";

const realtime = createRealtimeHandler({ db, auth });
app.get("/ws", realtime.upgradeHandler);
```

```typescript
// apps/api/src/routes/daemon-event.ts
import { realtime } from "../index";

app.post("/daemon-event", async (c) => {
  // validate, store messages...
  realtime.broadcast(`thread:${threadId}`, {
    type: "agent_output",
    data: daemonEvent,
  });
});
```

### Channel Types

```typescript
// Channel naming
type ChannelId =
  | `thread:${string}` // Agent chat streaming
  | `sandbox:${string}:${string}` // PTY terminal
  | `user:${string}`; // User notifications

// Thread channel — server → client
type ThreadEvent =
  | { type: "agent_output"; data: DaemonEvent }
  | { type: "status_change"; status: ThreadStatus }
  | { type: "turn_complete"; sessionId: string }
  | { type: "message_queued"; messageId: string }
  | { type: "sync_complete"; source: "local" };

// Thread channel — client → server
type ThreadClientEvent =
  | { type: "subscribe"; threadId: string }
  | { type: "send_message"; content: string };

// Sandbox channel — same as Terragon's proven pattern
type SandboxEvent = {
  type: "sandbox";
  id: string;
  state: TerminalState;
  ptyData?: string;
};

type SandboxClientEvent =
  | { type: "sandbox-pty-connect"; cols: number; rows: number }
  | { type: "sandbox-pty-input"; pid: number; input: string }
  | { type: "sandbox-pty-resize"; pid: number; cols: number; rows: number };
```

### Sandbox Channel — PTY Proxy

```
Browser ←WS→ Realtime Server ←SDK→ Sandbox Provider (E2B/Docker)
                                         │
                                    PTY inside sandbox
```

The sandbox channel resumes the sandbox via provider SDK, creates a PTY, and proxies I/O between browser and sandbox terminal.

### Connection Lifecycle

```
Client connects
  ├─ Auth validated (token check)
  ├─ Channel parsed and access control checked
  ├─ Added to room
  ├─ Initial state sent
  ├─ Heartbeat: ping/pong every 30s (3 missed → close)
  │
  ├─ Client disconnect:
  │   Thread channel: remove from room
  │   Sandbox channel: start 5min idle timer
  │     → No reconnect: kill PTY, release resources
  │     → Reconnect: cancel timer, reattach
  │
  └─ Server restart:
      Clients auto-reconnect (exponential backoff)
      Re-subscribe, get current state
```

### Frontend Integration

Updates to existing stubs at `apps/web/src/lib/websocket.ts`:

```typescript
export function createThreadConnection(threadId: string, token: string) {
  const ws = new WebSocket(
    `${WS_BASE_URL}/ws?channel=thread:${threadId}&token=${token}`
  );
  return {
    onAgentOutput: (cb: (event: DaemonEvent) => void) => { ... },
    onTurnComplete: (cb: (sessionId: string) => void) => { ... },
    onStatusChange: (cb: (status: ThreadStatus) => void) => { ... },
    sendMessage: (content: string) => { ... },
    close: () => ws.close(),
  };
}

export function createSandboxConnection(
  sandboxId: string, provider: string, token: string
) {
  const ws = new WebSocket(
    `${WS_BASE_URL}/ws?channel=sandbox:${sandboxId}:${provider}&token=${token}`
  );
  return {
    connect: (cols: number, rows: number) => { ... },
    sendInput: (pid: number, input: string) => { ... },
    resize: (pid: number, cols: number, rows: number) => { ... },
    onPtyData: (cb: (data: string) => void) => { ... },
    onStateChange: (cb: (state: TerminalState) => void) => { ... },
    close: () => ws.close(),
  };
}
```

---

## 7. Daemon Event Handler (Critical Path)

```
POST /api/daemon-event
  │
  ├─ Validate auth token
  ├─ Parse DaemonEvent[] (batched messages)
  │
  ├─ For each event:
  │   ├─ Store as threadMessage (role, content, toolCalls, source="cloud")
  │   ├─ If event contains session_id → update thread.sessionId
  │   └─ Broadcast to WebSocket channel thread:<threadId>
  │
  ├─ If event type is "result" (agent turn complete):
  │   ├─ Set thread.status = "awaiting_input"
  │   ├─ Release cloud lock (thread.lockedBy = null)
  │   ├─ Check for queued messages on this thread
  │   │   └─ If found → immediately dispatch next message to daemon
  │   └─ Broadcast { type: "turn_complete", sessionId }
  │
  └─ If event type is "custom-stop" (agent was stopped):
      ├─ Set thread.status = "awaiting_input"
      └─ Broadcast { type: "status_change", status: "awaiting_input" }
```

---

## 8. CLI Implementation Details

### Auth

```
fennec auth login                   # Browser OAuth flow, stores token
fennec auth login --token <key>     # Direct API key for CI/headless
fennec auth status                  # Show auth state

~/.fennec/config.json
{
  "apiEndpoint": "https://app.fennec.dev/api",
  "token": "fnc_...",
  "userId": "...",
  "defaultWorkspaceId": "..."
}
```

### `fennec session pull <thread-id>`

1. Validate auth
2. `GET /api/threads/<id>` — check access, fail if agent is working
3. `POST /api/threads/<id>/lock` — acquire local lock
4. `GET /api/threads/<id>/session` — fetch full session payload
5. Git clone or fetch+checkout branch into `~/.fennec/sessions/<id>/repo/`
6. Convert messages to `.jsonl`, write to `~/.claude/projects/<hash>/<sessionId>.jsonl`
7. Write manifest to `~/.fennec/sessions/<id>/manifest.json`
8. Print instructions with `claude --resume <sessionId>` command

### `fennec session push`

1. Detect current session from manifest in cwd ancestry
2. Prompt to commit uncommitted changes
3. `git push origin <branch>`
4. Read local `.jsonl`, find entries newer than `pulledAt`
5. `POST /api/threads/<id>/messages/sync` — upload new messages
6. `DELETE /api/threads/<id>/lock` — release lock
7. Update manifest with new sync state

### `fennec session status`

1. Read manifest
2. Show local state: uncommitted changes, commits ahead, new messages
3. Show remote state: lock status, thread status

### `fennec session end`

Same as push + sets thread status to `awaiting_input` (or `complete` with `--complete` flag).

---

## Summary

| Feature            | Key Mechanism                             | Terragon Reuse                          |
| ------------------ | ----------------------------------------- | --------------------------------------- |
| Session continuity | `--resume <sessionId>` on daemon spawn    | Partial — flag exists, storage doesn't  |
| Web agent chat     | WebSocket streaming of daemon events      | Adapt — broadcast pattern from PartyKit |
| Web terminal       | PTY proxy via sandbox provider SDK        | Lift — SandboxParty + xterm.js          |
| CLI pull           | Git clone + transcript download + lock    | Build new                               |
| CLI push           | Git push + transcript sync + unlock       | Build new                               |
| Realtime server    | Hono WebSocket adapter with channel rooms | Adapt — PartyKit room pattern           |
