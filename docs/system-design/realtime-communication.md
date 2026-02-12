# Real-Time Communication

> How real-time updates flow from server to browser via PartyKit WebSockets.
> Primary sources: `apps/broadcast/`, `packages/types/src/broadcast.ts`, `packages/shared/src/broadcast-server.ts`

## Architecture

```
┌─────────────┐    WebSocket     ┌───────────────────────┐
│   Browser    │◄───────────────►│  PartyKit Server      │
│   Client     │                 │  (Cloudflare Workers)  │
└──────┬──────┘                  └───────────┬───────────┘
       │                                     │
       │ Subscribes to:                      │ Receives HTTP POST from:
       │ - user:{userId}                     │ - Next.js server
       │ - sandbox:{base64}                  │
       │                                     │
       │                              ┌──────┴──────┐
       │                              │  Next.js    │
       │                              │  Server     │
       │                              └─────────────┘
```

## Two PartyKit Server Types

### 1. BroadcastServer (`apps/broadcast/src/server.ts`)

**Purpose:** Stateless message relay for user-level events.

```typescript
class BroadcastServer implements Party.Server {
  options = { hibernate: true }; // Stateless — hibernate when idle

  async onRequest(req) {
    if (req.method === "POST") {
      const message = await req.json();
      this.room.broadcast(JSON.stringify(message)); // Relay to all WebSocket clients
      return new Response("OK");
    }
  }
}
```

- Room ID = `user:{userId}`
- Server receives HTTP POST, broadcasts to all connected WebSocket clients
- No state maintained — pure relay

### 2. SandboxParty (`apps/broadcast/src/sandbox.ts`)

**Purpose:** Stateful PTY terminal session proxy.

```typescript
class SandboxParty implements Party.Server {
  options = { hibernate: false }; // Keep alive for PTY

  private infoByConnectionId: Record<
    string,
    {
      sandbox: ISandboxSession | null;
      ptyPid: number | null;
      state: BroadcastSandboxTerminalState;
    }
  >;
}
```

- Room ID = `sandbox:{base64({userId, threadId, sandboxId, sandboxProvider})}`
- Connects to sandbox (E2B/Daytona) and creates PTY session
- Streams terminal I/O bidirectionally between browser and sandbox
- Manages sandbox keepalive and timeout extension

## Channel Types

### User Channel

Format: `user:{userId}`

Used for all thread/settings updates. Published server-side via `publishBroadcastUserMessage()`.

### Sandbox Channel

Format: `sandbox:{base64JSON}`

Where base64JSON encodes: `{ userId, threadId, sandboxId, sandboxProvider }`

Used for terminal PTY streaming.

## Message Types

### `BroadcastUserMessage` (Server → Client)

```typescript
{
  type: "user",
  id: string,           // userId
  data: {
    threadId?: string,              // Which thread changed
    threadChatId?: string,          // Which chat changed
    messagesUpdated?: boolean,      // New agent messages available
    threadStatusUpdated?: string,   // New status value
    threadName?: string,            // Thread name changed
    isThreadUnread?: boolean,       // Read status changed
    isThreadCreated?: boolean,
    isThreadDeleted?: boolean,
    isThreadArchived?: boolean,
    hasErrorMessage?: boolean,
    environmentId?: string,         // Environment config changed
    userSettings?: boolean,         // User settings changed
    userFlags?: boolean,            // User flags changed
    userCredentials?: boolean,      // Credentials changed
    userCredits?: boolean,          // Credits changed
    automationId?: string,          // Automation changed
    slack?: boolean,                // Slack settings changed
  },
  dataByThreadId?: Record<string, BroadcastMessageThreadData> // Batch updates
}
```

### `BroadcastSandboxMessage` (PTY Server → Client)

```typescript
{
  type: "sandbox",
  id: string,            // sandboxId
  state: {
    status: "initial" | "initializing" | "connecting" | "reconnecting"
          | "connected" | "disconnected" | "error",
    pid: number | null,  // PTY process ID
    error?: string,
  },
  ptyData?: string,      // Terminal output data
}
```

### `BroadcastClientMessage` (Client → PTY Server)

```typescript
{
  type: "sandbox",
  id: string,
  data: {
    type: "sandbox-pty-connect" | "sandbox-pty-input" | "sandbox-pty-resize",
    input?: string,      // For pty-input
    cols?: number,       // For connect/resize
    rows?: number,       // For connect/resize
    pid?: number,        // Target PTY pid
  }
}
```

## Authentication

### WebSocket Connection Auth

File: `apps/broadcast/src/auth.ts` → `validateRequest()`

Three auth methods (checked in order):

1. **API Key** (query param `?apiKey=...`): Validated against `/api/internal/broadcast` on the main app
2. **Bearer Token** (query param `?token=...` or `Authorization` header): Validated against `/api/internal/broadcast`
3. **Internal Shared Secret** (header `X-Terragon-Secret`): For server-to-server POST requests

### HTTP POST Auth (Server → PartyKit)

Uses `X-Terragon-Secret` header with `INTERNAL_SHARED_SECRET` env var.

## Server-Side Publishing

File: `packages/shared/src/broadcast-server.ts`

```typescript
async function publishBroadcastUserMessage(message: BroadcastUserMessage) {
  const channel = { type: "user", id: message.id };
  await fetch(
    `${partySocketUrl}/parties/main/${getBroadcastChannelStr(channel)}`,
    {
      method: "POST",
      body: JSON.stringify(message),
      headers: { "X-Terragon-Secret": env.INTERNAL_SHARED_SECRET },
    },
  );
}
```

## PTY Terminal Flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant PK as SandboxParty (PartyKit)
    participant SB as Sandbox (E2B)

    B->>PK: WebSocket connect (with token)
    PK->>PK: validateRequest()
    PK->>B: state: "initializing"

    B->>PK: sandbox-pty-connect {cols, rows}
    PK->>SB: resumeSandboxSession()
    PK->>B: state: "connecting"
    PK->>SB: createPty({cols, rows, envs})
    SB-->>PK: pid
    PK->>B: state: "connected", pid

    loop Terminal I/O
        B->>PK: sandbox-pty-input {input, pid}
        PK->>SB: sendPtyInput(pid, input)
        SB-->>PK: onData callback
        PK->>B: ptyData: "..."
    end

    B->>PK: sandbox-pty-resize {cols, rows, pid}
    PK->>SB: resizePty(pid, {cols, rows})

    Note over PK: Extends sandbox timeout on activity (debounced 1 min)
    Note over PK: Calls keepalive API on activity (debounced 1 min)
```

## Sandbox Keepalive

The SandboxParty extends sandbox lifetime on terminal activity:

1. `extendSandboxTimeout()` — calls `sandbox.setTimeout(5min)` (debounced 1 min)
2. `setSandboxActive()` — POSTs to `/api/internal/broadcast/sandbox/keepalive` (debounced 1 min)

## PartyKit Configuration

File: `apps/broadcast/partykit.json`

- Main party: `BroadcastServer` (default, for user channels)
- Named party "sandbox": `SandboxParty` (for terminal connections)

## Fennec-v2 Notes

- The broadcast pattern is clean and reusable
- Consider whether PartyKit is the right choice or if a simpler WebSocket server would suffice
- The PTY streaming via PartyKit is elegant but ties you to Cloudflare edge
- The authentication delegation (validating tokens against the main app) is a good pattern
