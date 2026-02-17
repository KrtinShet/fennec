# Sandbox Terminal (Live PTY Access)

> Interactive terminal access to sandboxes while agents are running.
> Status: **Proposed** | Priority: **High**

## Problem

When the daemon spawns an agent harness (e.g., Claude CLI) inside a sandbox, the agent runs in **pipe mode** — no PTY is allocated:

```
Fennec Daemon (sandbox entrypoint)
  └─ cat prompt.txt | claude -p --output-format stream-json
       ↑ stdin: pipe (prompt file)         ↑ stdout: pipe (JSON events → API)
```

The user has **no way to get an interactive shell** into the sandbox while the agent is working. They cannot:

- Browse the filesystem to see what the agent has changed
- Run `git status` / `git diff` to inspect progress
- Execute commands to help unblock the agent
- Observe build output, test results, or logs in real-time
- Manually intervene when the agent is stuck

The sandbox is a black box until the agent finishes and results are streamed back through the API.

## Why This Matters

| Use Case                 | Value                                                                                                                  |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| **Trust & transparency** | Users need to see what autonomous agents are doing to their codebase in real-time, not just after the fact             |
| **Debugging**            | When an agent gets stuck or loops, the user needs to inspect the sandbox state to understand why                       |
| **Intervention**         | Users should be able to run a quick command (install a dep, fix a config file) to unblock the agent without killing it |
| **Pair programming**     | The highest-value interaction model: agent codes while user monitors and provides real-time guidance                   |
| **Learning**             | Watching the agent work teaches users how it approaches problems                                                       |

This is a **core differentiator** — most agent platforms treat execution as a black box. Live terminal access makes Fennec feel like pair programming, not a fire-and-forget job queue.

## Current Architecture Constraint

```
┌──────────────────────────────────────┐
│          Sandbox (VM/Container)      │
│                                      │
│  ┌──────────────────────┐            │
│  │   Fennec Daemon      │            │
│  │  (node, /home/user/  │            │
│  │   .fennec/daemon.js) │            │
│  │    │                 │            │
│  │    └─ Agent          │ ← pipe     │
│  │      (claude CLI)    │   mode     │
│  └──────────┬───────────┘            │
│             │                        │
│     Unix socket                      │
│  /tmp/fennec-daemon.sock             │
│             │                        │
│  Receives commands from API          │
│  POSTs results to /api/daemon-event  │
│                                      │
│  No shell server running.            │
│  No way to open a second             │
│  interactive session.                │
└──────────────────────────────────────┘
```

The Fennec daemon is the sole entrypoint. It communicates with the API server via HTTP POST (outbound results) and receives commands via a Unix socket at `/tmp/fennec-daemon.sock`. The agent process is its child, using piped stdio. The constraint is specifically about **interactive terminal access** — there is no PTY server, no SSH daemon, and no terminal multiplexer running alongside the daemon.

## Proposed Solution

Add a lightweight **WebSocket-to-PTY bridge** that runs alongside the daemon inside the sandbox. The web frontend connects to this bridge to get an interactive terminal.

### Architecture

```
┌──────────────────────────────────────────┐
│              Sandbox (VM/Container)       │
│                                          │
│  ┌─────────────┐    ┌─────────────────┐  │
│  │ Fennec       │    │  PTY Server     │  │
│  │ Daemon       │    │  (node)         │  │
│  │  (node)      │    │    │            │  │
│  │    │         │    │    └─ /bin/bash │  │
│  │    └─ Agent  │    │      (PTY)      │  │
│  │      (claude)│    │                 │  │
│  └─────────────┘    └────────┬────────┘  │
│                              │ WebSocket  │
└──────────────────────────────┼────────────┘
                               │
                    ┌──────────▼──────────┐
                    │   Fennec API        │
                    │   (WS proxy)        │
                    └──────────┬──────────┘
                               │
                    ┌──────────▼──────────┐
                    │   Web Frontend      │
                    │   (xterm.js)        │
                    └─────────────────────┘
```

### Components

#### 1. PTY Server (sandbox-side)

A minimal Node.js process that:

- Starts alongside the daemon during sandbox setup
- Listens on a local port (e.g., `0.0.0.0:9100`) for WebSocket connections
- On connection: spawns `/bin/bash` with a real PTY (via `node-pty`)
- Relays terminal I/O between the WebSocket and the PTY
- Supports multiple concurrent sessions (user can open several tabs)
- Sets `cwd` to the repo directory by default
- Inherits the sandbox's environment (same env vars the agent has)

```
Location: packages/sandbox/src/pty-server.ts (bundled like daemon)
Installed to: /home/user/.fennec/pty-server.mjs
Started by: installDaemon() during sandbox setup
```

#### 2. API Proxy

The Fennec API proxies WebSocket connections to the sandbox's PTY server:

- `GET /api/ws/terminal/:sandboxId` — upgrades to WebSocket
- API authenticates the user (session cookie), resolves sandbox connection info
- Proxies WS frames between frontend and sandbox PTY server
- Handles sandbox provider-specific connectivity (E2B port forwarding, Docker port mapping, Daytona workspace URL)

#### 3. Frontend Terminal (xterm.js)

A terminal component in the web UI:

- Uses [xterm.js](https://xtermjs.org/) for terminal rendering
- Connects via WebSocket to `/api/ws/terminal/:sandboxId`
- Full terminal emulation: colors, cursor, scrollback, resize (SIGWINCH)
- Accessible from the thread view while the agent is running
- Multiple terminal tabs supported

### Provider-Specific Connectivity

| Provider    | How to reach PTY server                                                                                                      |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **E2B**     | E2B exposes ports via `sandbox.getHostname(port)` — PTY server listens on known port, API connects via E2B's port forwarding |
| **Docker**  | Map PTY server port in `docker-compose.yml` or use `docker exec` as an alternative (simpler but less clean)                  |
| **Daytona** | Daytona workspaces expose ports via their API — similar to E2B                                                               |

### Alternative: Provider-Native Exec

Instead of running a custom PTY server, use each provider's built-in exec/terminal API:

| Provider    | Native API                                                                       |
| ----------- | -------------------------------------------------------------------------------- |
| **E2B**     | `sandbox.terminal.start()` — returns a Terminal object with stdin/stdout streams |
| **Docker**  | `docker exec -it <container> /bin/bash` via Docker Engine API                    |
| **Daytona** | Workspace exec endpoint                                                          |

**Trade-off**: Provider-native APIs are simpler to implement (no PTY server to install) but create provider-specific code paths in the API layer. The custom PTY server approach is provider-agnostic — every provider just needs to expose a port.

### Recommended Approach

**Phase 1 — Provider-native exec** (faster to ship):

- Use E2B's `sandbox.terminal` API in production
- Use Docker exec API for local dev
- Proxy through the Fennec API WebSocket endpoint
- Frontend renders with xterm.js

**Phase 2 — Custom PTY server** (better long-term):

- Bundle a PTY server alongside the daemon for provider-agnostic terminal access
- Standardize the connection model across all providers
- Add features: shared terminals (multiple users watching), read-only observer mode, terminal recording/replay

## Data Flow

```
User types "ls -la" in web terminal
  → xterm.js sends keystroke via WebSocket
  → API WS proxy forwards to sandbox PTY
  → PTY server writes to bash PTY stdin
  → bash executes, writes output to PTY stdout
  → PTY server sends output via WebSocket
  → API WS proxy forwards to frontend
  → xterm.js renders output
```

Latency budget: the full round-trip should be <100ms for the terminal to feel responsive. WebSocket keeps the connection persistent — no HTTP overhead per keystroke.

## Security Considerations

- Terminal access requires the same auth as the thread/sandbox (session cookie + workspace membership)
- The PTY shell runs as the same user as the agent — same permissions, same filesystem access
- Rate-limit WebSocket connections to prevent abuse
- Terminal sessions should auto-close when the sandbox hibernates or is destroyed
- Consider read-only mode for observers (team members watching but not typing)

## UI Integration

The terminal should be accessible from:

1. **Thread view** — a "Terminal" tab alongside the chat/activity stream, visible while the agent is running
2. **Task detail** — quick terminal access scoped to the task's sandbox
3. **Standalone** — `/terminal/:sandboxId` for direct access

Terminal panel should support:

- Split view: agent chat on top, terminal on bottom (or side-by-side)
- Resize handle between chat and terminal
- Multiple terminal tabs (like VS Code's integrated terminal)
- Visual indicator showing sandbox status (running/paused/hibernated)

## Schema Changes

No new tables required. The sandbox connection info (provider, sandboxId, port) is already tracked in the `thread` table's `sandbox_id` and `sandbox_provider` columns. The PTY server port can be a known constant (e.g., `9100`).

## Dependencies

- **xterm.js** + **@xterm/addon-fit** + **@xterm/addon-web-links** — frontend terminal emulation
- **node-pty** — PTY allocation in the sandbox (only if custom PTY server approach)
- Existing WebSocket infrastructure in `packages/realtime/` can be extended for terminal proxying
