# Real-Time Communication

> How real-time updates flow from server to browser via WebSocket.
> Primary sources: `packages/realtime/src/`, `apps/api/src/lib/realtime.ts`, `apps/web/src/lib/websocket.ts`

## Architecture

```
┌──────────────┐    WebSocket (ws)     ┌──────────────────────────────┐
│   Browser    │◄─────────────────────►│  Hono API Server (:8889)     │
│   Client     │                       │  ┌────────────────────────┐  │
└──────┬───────┘                       │  │  WebSocketServer (ws)  │  │
       │                               │  │  ↕                     │  │
       │ Connects to:                  │  │  ChannelManager        │  │
       │ - /ws/thread/:id              │  │  (in-process)          │  │
       │ - /ws/user                    │  └────────────────────────┘  │
       │ - /ws/sandbox/:id/:provider   │              ↑                │
       │                               │  Route handlers call         │
       │                               │  broadcast functions         │
       │                               └──────────────────────────────┘
       │
       │ Auth: ?token=<session_token>
```

The realtime system runs **in-process** within the Hono API server — no separate broadcast server, no Cloudflare Workers, no PartyKit.

## Package: `@fennec/realtime`

### Channel Types

Three channel types, each with a typed ID format:

| Type    | Format                           | Purpose                      | Idle timeout |
| ------- | -------------------------------- | ---------------------------- | ------------ |
| Thread  | `thread:<threadId>`              | Agent output, status changes | 30 minutes   |
| User    | `user:<userId>`                  | Thread/task/sprint updates   | Never        |
| Sandbox | `sandbox:<sandboxId>:<provider>` | PTY terminal I/O             | 5 minutes    |

```typescript
type ThreadChannelId = `thread:${string}`;
type UserChannelId = `user:${string}`;
type SandboxChannelId = `sandbox:${string}:${string}`;
type ChannelId = ThreadChannelId | SandboxChannelId | UserChannelId;
```

### ChannelManager

File: `packages/realtime/src/channel-manager.ts`

The core class that manages WebSocket connections and message routing.

```typescript
class ChannelManager {
  join(channelId, ws); // Subscribe a socket to a channel
  leave(channelId, ws); // Unsubscribe from a channel
  leaveAll(ws); // Remove socket from all channels
  broadcast(channelId, event); // Send event to all subscribers
  getConnectionCount(channelId); // Count active connections
  getChannels(); // List active channel IDs
  startHeartbeat(); // Begin ping/pong cycle (30s interval)
  stopHeartbeat(); // Stop heartbeat
  startIdleCleanup(); // Begin idle channel cleanup (60s interval)
  recordPong(ws); // Record pong from connection
  destroy(); // Close all connections and clean up
}
```

Features:

- **Heartbeat**: Pings every 30 seconds, closes connections that miss 3 heartbeats (90s stale timeout)
- **Idle cleanup**: Removes channels with no activity (sandbox: 5 min, thread: 30 min, user: never)
- **Activity tracking**: Per-channel last-activity timestamps

### Hono WebSocket Adapter

File: `packages/realtime/src/adapters/hono.ts`

```typescript
function createRealtimeHandler(options: {
  channelManager?: ChannelManager;
  authValidator: (
    token: string,
  ) => Promise<{ userId: string; workspaceId: string } | null>;
  authorizeChannel?: (
    channel: ParsedChannel,
    auth: { userId; workspaceId },
  ) => Promise<boolean>;
}): {
  channelManager: ChannelManager;
  injectWebSocket: (server: HttpServer) => void;
};
```

The adapter:

1. Listens for HTTP `upgrade` events on `/api/ws/*` paths
2. Extracts auth token from `?token=` query parameter
3. Validates via `authValidator` (Better Auth bearer plugin)
4. Resolves channel from URL path
5. Authorizes channel access (workspace membership check for thread/sandbox)
6. Upgrades to WebSocket and joins the channel

**URL → Channel mapping:**

| URL Path                               | Channel ID                       |
| -------------------------------------- | -------------------------------- |
| `/api/ws/thread/:threadId`             | `thread:<threadId>`              |
| `/api/ws/user`                         | `user:<authenticatedUserId>`     |
| `/api/ws/sandbox/:sandboxId/:provider` | `sandbox:<sandboxId>:<provider>` |

**Close codes:**

- `4001` — Unauthorized (missing/invalid token)
- `4002` — Invalid channel (unrecognized path)
- `4003` — Forbidden (not a workspace member)

## Event Types

### Thread Events

Broadcast to `thread:<threadId>` channels:

```typescript
interface AgentOutputEvent {
  type: "agent_output";
  content: string;
  messageType: "assistant" | "tool_use" | "tool_result";
  sessionId?: string;
  parentToolUseId?: string | null;
  metadata?: Record<string, unknown>;
  timestamp: string;
}

interface StatusChangeEvent {
  type: "status_change";
  fromStatus: string;
  toStatus: string;
  timestamp: string;
}

interface TurnCompleteEvent {
  type: "turn_complete";
  sessionId: string;
  messageSummary?: string;
  timestamp: string;
}

interface MessageQueuedEvent {
  type: "message_queued";
  messageId: string;
  content: string;
  timestamp: string;
}
```

### User Events

Broadcast to `user:<userId>` channels (debounced at 1 second per entity):

```typescript
interface ThreadUpdateEvent {
  type: "thread_update";
  threadId: string;
  threadTitle?: string;
  update: Record<string, unknown>; // e.g. { status: "created" }
  timestamp: string;
}

interface TaskUpdateEvent {
  type: "task_update";
  taskId: string;
  taskTitle?: string;
  fieldChanged: string;
  oldValue?: unknown;
  newValue?: unknown;
  timestamp: string;
}

interface SprintUpdateEvent {
  type: "sprint_update";
  sprintId: string;
  sprintName?: string;
  status: string;
  timestamp: string;
}

interface NotificationEvent {
  type: "notification";
  title: string;
  message: string;
  level: "info" | "warn" | "error";
  metadata?: Record<string, unknown>;
  timestamp: string;
}
```

### Sandbox Events

Broadcast to `sandbox:<sandboxId>:<provider>` channels:

```typescript
interface SandboxPtyOutputEvent {
  type: "sandbox_pty_output";
  data: string;
  timestamp: string;
}

interface SandboxPtyConnectedEvent {
  type: "sandbox_pty_connected";
  cols: number;
  rows: number;
  timestamp: string;
}

interface SandboxPtyDisconnectedEvent {
  type: "sandbox_pty_disconnected";
  reason: "idle" | "error" | "shutdown" | "user";
  message?: string;
  timestamp: string;
}

interface SandboxStatusEvent {
  type: "sandbox_status";
  status:
    | "provisioning"
    | "booting"
    | "running"
    | "paused"
    | "hibernated"
    | "stopped"
    | "error";
  previousStatus?: string;
  timestamp: string;
}
```

## Broadcast Functions

### Thread Channel (`packages/realtime/src/channels/thread-channel.ts`)

| Function                 | When called                              |
| ------------------------ | ---------------------------------------- |
| `broadcastAgentOutput`   | Daemon event with assistant/user message |
| `broadcastStatusChange`  | Thread status transitions                |
| `broadcastTurnComplete`  | Agent turn finishes (result/stop/error)  |
| `broadcastMessageQueued` | User message queued while agent working  |

### User Channel (`packages/realtime/src/channels/user-channel.ts`)

| Function                      | When called                          |
| ----------------------------- | ------------------------------------ |
| `broadcastThreadUpdate`       | Thread CRUD, status changes          |
| `broadcastTaskUpdate`         | Task CRUD, assignment, field changes |
| `broadcastSprintUpdate`       | Sprint CRUD, start, complete         |
| `broadcastNotification`       | General notifications                |
| `broadcastNewMessage`         | New message in thread                |
| `broadcastToWorkspaceMembers` | Fan-out to all workspace members     |

User events are **debounced** at 1 second per entity to prevent flooding.

### Sandbox Channel (`packages/realtime/src/channels/sandbox-channel.ts`)

| Function                   | When called                  |
| -------------------------- | ---------------------------- |
| `broadcastPtyOutput`       | Terminal output from sandbox |
| `broadcastPtyConnected`    | PTY session established      |
| `broadcastPtyDisconnected` | PTY session ended            |
| `registerPtySession`       | New PTY session started      |
| `cleanupPtySession`        | Session cleanup              |

PTY sessions have idle timeout:

- **Warning** at 4 minutes of inactivity
- **Disconnect** at 5 minutes of inactivity

## Server-Side Usage

File: `apps/api/src/lib/realtime.ts`

```typescript
// Get the singleton ChannelManager
const channelManager = getChannelManager();

// Broadcast from route handlers
broadcastAgentOutput(channelManager, threadId, text, "assistant", {
  sessionId,
});
broadcastThreadUpdate(
  channelManager,
  userId,
  threadId,
  { status: "created" },
  threadTitle,
);
broadcastTaskUpdate(channelManager, userId, taskId, "status");
```

The realtime handler is created lazily via `getRealtimeHandler()`. It's injected into the Node.js HTTP server at startup via `injectWebSocket(server)`.

Auth validation uses Better Auth's bearer plugin to verify session tokens from the WebSocket query parameter.

Channel authorization checks workspace membership:

- **Thread channels**: Looks up the thread's `workspaceId`, verifies user is a workspace member
- **Sandbox channels**: Looks up the thread that owns the sandbox, then verifies workspace membership
- **User channels**: Always allowed (scoped to the authenticated user's own ID)

## Client-Side Usage

### WebSocket Client

File: `apps/web/src/lib/websocket.ts`

```typescript
// Factory functions
createThreadConnection(threadId, token)    → RealtimeConnection
createUserConnection(token)                → RealtimeConnection
createSandboxConnection(sandboxId, provider, token) → RealtimeConnection
```

Each `RealtimeConnection` provides:

- `subscribe<T>(eventType, callback)` — subscribe to specific event types (or `"*"` for all)
- `onStatusChange(callback)` — connection status changes
- `send(data)` — send JSON to server (e.g., PTY input)
- `close()` — disconnect

Features:

- Automatic reconnection with exponential backoff (1s → 30s, max 10 attempts)
- Random jitter on reconnect delays
- Responds to server pings with pongs

### WebSocket Context Provider

File: `apps/web/src/contexts/websocket-context.tsx`

```typescript
function WebSocketProvider({ children }) {
  // Maintains a persistent user connection
  // Auto-invalidates React Query caches on events:
  //   thread_update → invalidate ["threads"]
  //   task_update   → invalidate ["tasks"]
  //   sprint_update → invalidate ["sprints"]
}
```

```typescript
const { createThreadConnection, userConnectionStatus, subscribeUser } =
  useWebSocket();
```

The provider:

1. Creates a persistent `user` connection on mount (uses session token)
2. Auto-invalidates TanStack React Query caches when user events arrive
3. Exposes factory functions for thread and sandbox connections (caller manages lifecycle)
4. Provides `subscribeUser()` to subscribe to the shared user connection without creating new WebSockets

## Message Wire Format

All messages sent over WebSocket follow the `RealtimeMessage` envelope:

```typescript
interface RealtimeMessage {
  channel: ChannelId; // e.g. "thread:abc-123"
  event: RealtimeEvent; // The typed event payload
  timestamp: string; // ISO 8601
}
```

Client → Server messages (for sandbox PTY):

```typescript
{ type: "sandbox_pty_input", data: "ls -la\n" }
{ type: "sandbox_pty_resize", cols: 120, rows: 40 }
{ type: "pong" }  // response to server ping
```

## Data Flow Example

```
Agent in sandbox produces output
  → Daemon batches messages
  → POST /api/daemon-event (with X-Daemon-Token)
  → daemon-event route:
      1. Inserts into thread_message table
      2. Calls broadcastAgentOutput(channelManager, threadId, text, "assistant")
      3. ChannelManager sends to all WebSocket clients on thread:<threadId>
  → Browser receives agent_output event
  → React component renders streaming output
```
