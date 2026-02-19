# 05 — Sandbox Environment

> Provider abstraction, lifecycle flow, daemon installation, MCP config, agent config files, environment variables, provider-specific details, sandbox contract, and terminal access.
> Primary sources: `packages/sandbox/src/`, `containers/base/`

---

## 1. Provider Abstraction

File: `packages/sandbox/src/provider.ts`

```typescript
async function getSandboxProvider(
  provider: SandboxProvider,
): Promise<ISandboxProvider> {
  switch (provider) {
    case "e2b":
      return new E2BProvider();
    case "daytona":
      return new DaytonaProvider();
    case "docker":
      return new DockerProvider(); // dev/test only
    case "mock":
      return new MockProvider(); // test only
  }
}
```

Providers are lazy-loaded via dynamic `import()` to avoid loading unused SDKs.

Default provider is read from `SANDBOX_PROVIDER` env var, falling back to `"docker"`.

### `ISandboxProvider` Interface

File: `packages/sandbox/src/types.ts`

```typescript
interface ISandboxProvider {
  getSandboxOrNull(sandboxId: string): Promise<ISandboxSession | null>;
  getOrCreateSandbox(
    sandboxId: string | null,
    options: CreateSandboxOptions,
  ): Promise<ISandboxSession>;
  hibernateById(sandboxId: string): Promise<void>;
  extendLife(sandboxId: string): Promise<void>;
}
```

### `ISandboxSession` Interface

```typescript
interface ISandboxSession {
  readonly sandboxId: string;
  readonly sandboxProvider: SandboxProvider;
  readonly homeDir: string;
  readonly repoDir: string;
  hibernate(): Promise<void>;
  runCommand(command: string, options?): Promise<CommandResult>;
  runBackgroundCommand(command: string, options?): Promise<void>;
  shutdown(): Promise<void>;
  readTextFile(path: string): Promise<string>;
  writeTextFile(path: string, content: string): Promise<void>;
  writeFile(path: string, content: Uint8Array): Promise<void>;
}
```

### Sandbox Sizes

- `"small"` — default
- `"large"` — more CPU/RAM

### Providers

| Provider    | Use Case               | Notes                                       |
| ----------- | ---------------------- | ------------------------------------------- |
| **E2B**     | Primary production     | Cloud VMs with auto-pause                   |
| **Daytona** | Alternative cloud      | `packages/sandbox/src/providers/daytona.ts` |
| **Docker**  | Local development/test | `packages/sandbox/src/providers/docker.ts`  |
| **Mock**    | Unit tests             | `packages/sandbox/src/providers/mock.ts`    |

---

## 2. Current Implementation (v2): Lifecycle Flow

### 2.1 State Diagram

```mermaid
stateDiagram-v2
    [*] --> Provisioning: getOrCreateSandbox(null)
    Provisioning --> ProvisioningDone: VM created
    ProvisioningDone --> CloningRepo: setupSandboxOneTime()
    CloningRepo --> ConfiguringGit: git config + branch
    ConfiguringGit --> InstallingDaemon: installDaemon()
    InstallingDaemon --> StartingDaemon: startDaemon()
    StartingDaemon --> WaitingReady: waitForDaemonReady()
    WaitingReady --> Running: Daemon ready via Unix socket ping
    Running --> Running: Agent working
    Running --> Paused: Sandbox hibernated
    Paused --> Running: Resume (getOrCreateSandbox(id))

    state Running {
        [*] --> EveryTimeSetup: setupSandboxEveryTime()
        EveryTimeSetup --> DaemonRunning: Daemon active
        DaemonRunning --> AgentExecuting: Command received via Unix socket
        AgentExecuting --> DaemonRunning: Agent complete
    }
```

### 2.2 Status Tracking

Stored in `thread.sandbox_status`:

```
sandbox_status: "provisioning" -> "booting" -> "running" -> "paused" -> "hibernated" -> "stopped" -> "error"
```

The `bootingSubstatus` field provides detailed progress messages during setup (e.g., "Cloning repository...", "Installing daemon...", "Starting daemon...").

Status updates are pushed via `onStatusUpdate` callback -> updates DB -> broadcasts via WebSocket.

### 2.3 Sandbox Manager

File: `apps/api/src/services/sandbox-manager.ts` — `getOrCreateSandboxForThread()`

This is the API-level orchestrator that wraps provider calls:

1. Opens a DB transaction with `FOR UPDATE` lock on the thread row (prevents concurrent sandbox creation)
2. Checks for existing sandbox in error/stopped state -> marks for cleanup
3. Updates thread status to `provisioning`
4. Calls `getOrCreateSandbox()` from `@fennec/sandbox`
5. Runs one-time setup (new sandbox) or every-time setup (resume)
6. Installs and starts daemon
7. Returns sandbox session

---

## 3. Create Flow (New Sandbox)

### 3.1 Provision VM

```typescript
const sandbox = await provider.getOrCreateSandbox(null, options);
```

### 3.2 One-Time Setup (`setupSandboxOneTime`)

File: `packages/sandbox/src/setup.ts`

Only runs on sandbox creation:

1. **Profile setup**: Writes `~/.profile` with `export FENNEC=true`, PATH setup
2. **Git clone**: `git clone --filter=blob:none --no-recurse-submodules {url} {repoDir}` with retry (3 attempts with 2s/5s/10s delays on network errors)
3. **Git config**: Sets `user.name` (default: "Fennec"), `user.email` (default: "fennec@fennec.dev"), `core.pager=cat`
4. **Branch creation**: Creates `fennec/{threadId}-{nanoid(6)}` branch (from `origin/{branch}` if specified)
5. **Git clean**: `git clean -fxd`

### 3.3 Every-Time Setup (`setupSandboxEveryTime`)

File: `packages/sandbox/src/setup.ts`

Runs on both create and resume:

1. **Git credentials**: Writes `~/.git-credentials` with GitHub token, configures `credential.helper store`

### 3.4 Daemon Installation

File: `packages/sandbox/src/daemon.ts`

Files installed to `/home/user/.fennec/` (`DAEMON_DIR`):

| File                                | Content                                              |
| ----------------------------------- | ---------------------------------------------------- |
| `/home/user/.fennec/daemon.js`      | Bundled daemon binary                                |
| `/home/user/.fennec/mcp-server.mjs` | Bundled MCP server                                   |
| `/home/user/.fennec/mcp.json`       | MCP config (Fennec server + user-configured servers) |
| `/home/user/.fennec/daemon.hash`    | SHA-256 hash for update detection                    |
| `/home/user/.fennec/daemon.pid`     | PID file for process management                      |
| `/home/user/.fennec/daemon.log`     | Daemon stdout/stderr                                 |

### 3.5 Daemon Start

```bash
cd /home/user/.fennec && node /home/user/.fennec/daemon.js \
  [--mcp-config /home/user/.fennec/mcp.json] \
  > /home/user/.fennec/daemon.log 2>&1 &
```

PID is written to `/home/user/.fennec/daemon.pid`.

### 3.6 Daemon Ready Check

`waitForDaemonReady()` probes the Unix socket at `/tmp/fennec-daemon.sock`:

- Sends a `{"type":"ping"}` message via `socat`
- Retries up to 20 times with 500ms intervals (10s total timeout)
- Fails with error if daemon doesn't respond

---

## 4. Resume Flow (Existing Sandbox)

```typescript
const sandbox = await provider.getOrCreateSandbox(existingId, options);
```

1. Provider resumes/wakes the VM
2. `setupSandboxEveryTime()` runs (git credentials refresh)
3. Skip one-time setup (no clone, no branch)
4. Daemon update check: compares SHA-256 hash of current daemon file vs new one
5. If hash differs: write new bundle + hash, kill and restart daemon

---

## 5. Communication with Daemon

Messages are sent to the daemon via Unix socket at `/tmp/fennec-daemon.sock`:

**From API server (turn processor / queue processor):**

- Uses `writeToUnixSocket()` from `@fennec/daemon/runtime` directly

**From sandbox package (during setup):**

- Uses `sendMessageToDaemon()` from `packages/sandbox/src/daemon.ts`
- Writes JSON envelope to temp file -> pipes via `socat` to Unix socket

---

## 6. MCP Configuration

File: `packages/sandbox/src/mcp-config.ts` — `buildMcpConfig()`

Generates MCP config that tells the Claude CLI about the Fennec MCP server:

```json
{
  "mcpServers": {
    "fennec": {
      "command": "node",
      "args": ["/home/user/.fennec/mcp-server.mjs"],
      "env": {
        "FENNEC_TOKEN": "{daemonToken}",
        "FENNEC_API_URL": "{apiUrl}",
        "FENNEC_WORKSPACE_ID": "{workspaceId}",
        "FENNEC_PROJECT_ID": "{projectId}",
        "FENNEC_THREAD_ID": "{threadId}"
      }
    }
  }
}
```

Written to `/home/user/.fennec/mcp.json` during daemon installation.

---

## 7. Agent Config Files

Per-agent config written to sandbox (see `updateAgentFiles()` in `packages/sandbox/src/setup.ts`):

| Agent      | Directory             | Credentials         | System Prompt | Extra                                      |
| ---------- | --------------------- | ------------------- | ------------- | ------------------------------------------ |
| claudeCode | `~/.claude/`          | `.credentials.json` | `CLAUDE.md`   | —                                          |
| codex      | `~/.codex/`           | `auth.json`         | `AGENTS.md`   | `config.toml` (MCP)                        |
| amp        | `~/.config/`          | —                   | `AGENTS.md`   | `amp/settings.json`                        |
| opencode   | `~/.config/opencode/` | —                   | `AGENTS.md`   | `opencode.json` + `plugin/auto-approve.ts` |
| gemini     | `~/.gemini/`          | —                   | `GEMINI.md`   | `settings.json`                            |

---

## 8. Environment Variables

File: `packages/sandbox/src/env.ts`

```typescript
function getSandboxEnv({ ghToken, userEnvVars, agentCredentials, overrides }) {
  return {
    FENNEC: "true", // Indicates running in Fennec sandbox
    TERM: "xterm-256color",
    LANG: "en_US.UTF-8",
    GH_TOKEN: ghToken, // GitHub token
    GITHUB_TOKEN: ghToken, // GitHub token (alt name)
    ...userEnvVars, // User-defined env vars
    ...agentCredentials, // Agent API keys
    ...overrides, // Explicit overrides (highest priority)
  };
}
```

---

## 9. Sandbox Operations

### Hibernate

```typescript
await hibernateSandbox({ sandboxProvider, sandboxId });
// -> provider.hibernateById(sandboxId)
```

### Extend Life

```typescript
await extendSandboxLife({ sandboxProvider, sandboxId });
// -> provider.extendLife(sandboxId)
```

### Git Operations (Post-Agent)

After agent completes, the server:

1. Gets git diff from sandbox
2. Commits changes with AI-generated commit message
3. Pushes branch to remote
4. Creates PR if auto-create enabled

---

## 10. Phase 12 Evolution (v3): Sandbox Contract

> Status: **Implemented** — sandbox lifecycle updated for external gateway architecture
> Epic: E40 — Daemon as Stateless Gateway

With the daemon extracted to an external gateway service (see [04-agent-system.md](./04-agent-system.md)), sandboxes become **pure execution environments**. This section defines what a sandbox must provide and what it no longer includes.

### 10.1 What the Sandbox MUST Provide

#### Filesystem

| Path         | Description                                                    |
| ------------ | -------------------------------------------------------------- |
| `/workspace` | Writable project directory. Git repo cloned here during setup. |
| `/home/user` | User home directory. Writable.                                 |
| `/tmp`       | Temporary directory. Writable.                                 |

The gateway accesses the sandbox filesystem via:

- **Docker (local dev)**: `docker exec` to run commands, `docker cp` for file transfer
- **E2B (production)**: E2B SDK API (`runCommand`, `readTextFile`, `writeTextFile`)

#### Installed Software

| Software       | Required Version | Purpose                         |
| -------------- | ---------------- | ------------------------------- |
| `git`          | 2.x+             | Repository operations           |
| `node`         | 20.x+            | Running build scripts, npm/pnpm |
| `python3`      | 3.10+            | Python project support          |
| `pnpm` / `npm` | Latest           | Package management              |
| `bash`         | 5.x+             | Shell scripting                 |

#### Environment Variables (Set by Gateway)

These are injected by the gateway when executing commands inside the sandbox. They are **not** baked into the sandbox image.

| Variable         | Source                         | Description                          |
| ---------------- | ------------------------------ | ------------------------------------ |
| `GITHUB_TOKEN`   | Workspace credentials          | Git authentication for private repos |
| `REPO_URL`       | Project configuration          | Repository URL to clone              |
| `BRANCH`         | Project configuration          | Git branch to checkout               |
| Custom user vars | Workspace environment settings | User-defined environment variables   |

### 10.2 What the Sandbox NO LONGER Provides

#### Removed: Daemon Process

| Item               | Previous Location                | Status                                          |
| ------------------ | -------------------------------- | ----------------------------------------------- |
| `daemon.js` bundle | `/home/user/.fennec/daemon.js`   | **Removed** — daemon runs externally            |
| `daemon.pid`       | `/home/user/.fennec/daemon.pid`  | **Removed** — no daemon process in sandbox      |
| `daemon.log`       | `/home/user/.fennec/daemon.log`  | **Removed** — gateway has its own logging       |
| `daemon.hash`      | `/home/user/.fennec/daemon.hash` | **Removed** — no bundle update detection needed |

#### Removed: IPC Socket

| Item               | Previous Location         | Status                                                          |
| ------------------ | ------------------------- | --------------------------------------------------------------- |
| Unix socket        | `/tmp/fennec-daemon.sock` | **Removed** — no IPC between API and sandbox                    |
| `socat` dependency | System package            | **No longer required** — was only used for socket communication |

#### Removed: Environment Variables

| Variable            | Status                                                                    |
| ------------------- | ------------------------------------------------------------------------- |
| `DAEMON_SECRET`     | **Removed from sandbox** — auth moves to gateway HTTP headers             |
| `DAEMON_TOKEN`      | **Removed from sandbox** — was passed to agent process by internal daemon |
| `CLAUDE_CONFIG_DIR` | **Removed from sandbox** — gateway manages Claude CLI config externally   |

#### Removed: MCP Configuration Inside Sandbox

| Item             | Previous Location                   | Status                                                              |
| ---------------- | ----------------------------------- | ------------------------------------------------------------------- |
| `mcp.json`       | `/home/user/.fennec/mcp.json`       | **Removed** — MCP config passed by gateway via CLI flags            |
| `mcp-server.mjs` | `/home/user/.fennec/mcp-server.mjs` | **Removed** — MCP server runs alongside gateway, not inside sandbox |

### 10.3 Gateway-to-Sandbox Connection Mechanism

#### Docker (Local Development)

```
Gateway --docker exec--> Container
```

- **Command execution**: `docker exec <container-id> <command>`
- **File read**: `docker exec <container-id> cat <path>`
- **File write**: `docker cp` or `docker exec ... tee`
- **No SSH required**: Docker exec provides direct access
- **No port mapping needed**: Gateway connects via Docker daemon API

#### E2B (Cloud Production)

```
Gateway --E2B SDK API--> E2B Sandbox Instance
```

- **Command execution**: `sandbox.runCommand(command, options)`
- **File read**: `sandbox.readTextFile(path)`
- **File write**: `sandbox.writeTextFile(path, content)`
- **No SSH required**: E2B SDK handles connectivity
- **Timeout**: 30 second default execution timeout

#### Daytona (Future)

```
Gateway --Daytona API--> Daytona Workspace
```

- Follows same pattern as E2B: SDK-based command execution and file I/O
- Specific integration to be defined when Daytona support is added

### 10.4 Simplified Lifecycle (v3)

```
1. API Server requests sandbox via sandbox-manager
2. Sandbox provider (Docker/E2B) provisions container
3. Setup script runs: git clone, branch checkout, dependency install
4. Sandbox status set to "running" in DB
5. Gateway receives execution request with sandboxId
6. Gateway executes agent commands against sandbox filesystem
7. When idle: sandbox hibernates (preserves filesystem)
8. When resumed: sandbox wakes, gateway re-targets it
```

Key change: Steps 5-6 no longer involve starting a daemon inside the sandbox. The gateway manages agent processes externally.

### 10.5 Sandbox Image Requirements

The sandbox Docker image (at `containers/base/`) should be simplified:

**Keep:**

- Base OS (Ubuntu/Debian)
- git, node, python3, bash
- Package managers (pnpm, npm, pip)
- User account setup (`/home/user`)
- Working directory at `/workspace`

**Remove:**

- Node.js daemon startup script
- socat package (was needed for Unix socket probing)
- Any daemon-related configuration files
- `DAEMON_SECRET` in container environment

---

## 11. Sandbox Terminal (Live PTY Access)

> Status: **Proposed** | Priority: **High**

### 11.1 Problem

When the daemon spawns an agent harness (e.g., Claude CLI) inside a sandbox, the agent runs in **pipe mode** — no PTY is allocated:

```
Fennec Daemon (sandbox entrypoint)
  +-- cat prompt.txt | claude -p --output-format stream-json
       ^ stdin: pipe (prompt file)         ^ stdout: pipe (JSON events -> API)
```

The user has **no way to get an interactive shell** into the sandbox while the agent is working. They cannot:

- Browse the filesystem to see what the agent has changed
- Run `git status` / `git diff` to inspect progress
- Execute commands to help unblock the agent
- Observe build output, test results, or logs in real-time
- Manually intervene when the agent is stuck

The sandbox is a black box until the agent finishes and results are streamed back through the API.

### 11.2 Why This Matters

| Use Case                 | Value                                                                                                                  |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| **Trust & transparency** | Users need to see what autonomous agents are doing to their codebase in real-time, not just after the fact             |
| **Debugging**            | When an agent gets stuck or loops, the user needs to inspect the sandbox state to understand why                       |
| **Intervention**         | Users should be able to run a quick command (install a dep, fix a config file) to unblock the agent without killing it |
| **Pair programming**     | The highest-value interaction model: agent codes while user monitors and provides real-time guidance                   |
| **Learning**             | Watching the agent work teaches users how it approaches problems                                                       |

This is a **core differentiator** — most agent platforms treat execution as a black box. Live terminal access makes Fennec feel like pair programming, not a fire-and-forget job queue.

### 11.3 Proposed Solution

Add a lightweight **WebSocket-to-PTY bridge** that runs alongside the daemon inside the sandbox. The web frontend connects to this bridge to get an interactive terminal.

#### Architecture

```
┌──────────────────────────────────────────┐
│              Sandbox (VM/Container)       │
│                                          │
│  ┌─────────────┐    ┌─────────────────┐  │
│  │ Fennec       │    │  PTY Server     │  │
│  │ Daemon       │    │  (node)         │  │
│  │  (node)      │    │    │            │  │
│  │    │         │    │    +-- /bin/bash │  │
│  │    +-- Agent │    │      (PTY)      │  │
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

#### Components

**1. PTY Server (sandbox-side)**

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

**2. API Proxy**

The Fennec API proxies WebSocket connections to the sandbox's PTY server:

- `GET /api/ws/terminal/:sandboxId` — upgrades to WebSocket
- API authenticates the user (session cookie), resolves sandbox connection info
- Proxies WS frames between frontend and sandbox PTY server
- Handles sandbox provider-specific connectivity (E2B port forwarding, Docker port mapping, Daytona workspace URL)

**3. Frontend Terminal (xterm.js)**

A terminal component in the web UI:

- Uses xterm.js for terminal rendering
- Connects via WebSocket to `/api/ws/terminal/:sandboxId`
- Full terminal emulation: colors, cursor, scrollback, resize (SIGWINCH)
- Accessible from the thread view while the agent is running
- Multiple terminal tabs supported

### 11.4 Provider-Specific Connectivity

| Provider    | How to reach PTY server                                                                                                      |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **E2B**     | E2B exposes ports via `sandbox.getHostname(port)` — PTY server listens on known port, API connects via E2B's port forwarding |
| **Docker**  | Map PTY server port in `docker-compose.yml` or use `docker exec` as an alternative (simpler but less clean)                  |
| **Daytona** | Daytona workspaces expose ports via their API — similar to E2B                                                               |

### 11.5 Alternative: Provider-Native Exec

Instead of running a custom PTY server, use each provider's built-in exec/terminal API:

| Provider    | Native API                                                                       |
| ----------- | -------------------------------------------------------------------------------- |
| **E2B**     | `sandbox.terminal.start()` — returns a Terminal object with stdin/stdout streams |
| **Docker**  | `docker exec -it <container> /bin/bash` via Docker Engine API                    |
| **Daytona** | Workspace exec endpoint                                                          |

**Trade-off**: Provider-native APIs are simpler to implement (no PTY server to install) but create provider-specific code paths in the API layer. The custom PTY server approach is provider-agnostic — every provider just needs to expose a port.

### 11.6 Recommended Approach

**Phase 1 — Provider-native exec** (faster to ship):

- Use E2B's `sandbox.terminal` API in production
- Use Docker exec API for local dev
- Proxy through the Fennec API WebSocket endpoint
- Frontend renders with xterm.js

**Phase 2 — Custom PTY server** (better long-term):

- Bundle a PTY server alongside the daemon for provider-agnostic terminal access
- Standardize the connection model across all providers
- Add features: shared terminals (multiple users watching), read-only observer mode, terminal recording/replay

### 11.7 Data Flow

```
User types "ls -la" in web terminal
  -> xterm.js sends keystroke via WebSocket
  -> API WS proxy forwards to sandbox PTY
  -> PTY server writes to bash PTY stdin
  -> bash executes, writes output to PTY stdout
  -> PTY server sends output via WebSocket
  -> API WS proxy forwards to frontend
  -> xterm.js renders output
```

Latency budget: the full round-trip should be <100ms for the terminal to feel responsive. WebSocket keeps the connection persistent — no HTTP overhead per keystroke.

### 11.8 Security Considerations

- Terminal access requires the same auth as the thread/sandbox (session cookie + workspace membership)
- The PTY shell runs as the same user as the agent — same permissions, same filesystem access
- Rate-limit WebSocket connections to prevent abuse
- Terminal sessions should auto-close when the sandbox hibernates or is destroyed
- Consider read-only mode for observers (team members watching but not typing)

### 11.9 UI Integration

The terminal should be accessible from:

1. **Thread view** — a "Terminal" tab alongside the chat/activity stream, visible while the agent is running
2. **Task detail** — quick terminal access scoped to the task's sandbox
3. **Standalone** — `/terminal/:sandboxId` for direct access

Terminal panel should support:

- Split view: agent chat on top, terminal on bottom (or side-by-side)
- Resize handle between chat and terminal
- Multiple terminal tabs (like VS Code's integrated terminal)
- Visual indicator showing sandbox status (running/paused/hibernated)

### 11.10 Schema & Dependencies

No new tables required. The sandbox connection info (provider, sandboxId, port) is already tracked in the `thread` table's `sandbox_id` and `sandbox_provider` columns. The PTY server port can be a known constant (e.g., `9100`).

Dependencies:

- **xterm.js** + **@xterm/addon-fit** + **@xterm/addon-web-links** — frontend terminal emulation
- **node-pty** — PTY allocation in the sandbox (only if custom PTY server approach)
- Existing WebSocket infrastructure in `packages/realtime/` can be extended for terminal proxying
