# Sandbox Lifecycle

> How sandboxes are created, configured, used, and torn down.
> Primary source: `packages/sandbox/src/`

## Provider Abstraction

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

### Provider Interface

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

- **E2B** — primary production provider, cloud VMs with auto-pause
- **Daytona** — alternative cloud provider (`packages/sandbox/src/providers/daytona.ts`)
- **Docker** — local development/testing
- **Mock** — unit tests

Default provider is read from `SANDBOX_PROVIDER` env var, falling back to `"docker"`.

## Lifecycle Flow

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

## Status Tracking

Stored in `thread.sandbox_status`:

```
sandbox_status: "provisioning" → "booting" → "running" → "paused" → "hibernated" → "stopped" → "error"
```

The `bootingSubstatus` field provides detailed progress messages during setup (e.g., "Cloning repository...", "Installing daemon...", "Starting daemon...").

Status updates are pushed via `onStatusUpdate` callback → updates DB → broadcasts via WebSocket.

## Sandbox Manager

File: `apps/api/src/services/sandbox-manager.ts` — `getOrCreateSandboxForThread()`

This is the API-level orchestrator that wraps provider calls:

1. Opens a DB transaction with `FOR UPDATE` lock on the thread row (prevents concurrent sandbox creation)
2. Checks for existing sandbox in error/stopped state → marks for cleanup
3. Updates thread status to `provisioning`
4. Calls `getOrCreateSandbox()` from `@fennec/sandbox`
5. Runs one-time setup (new sandbox) or every-time setup (resume)
6. Installs and starts daemon
7. Returns sandbox session

## Create Flow (New Sandbox)

### 1. Provision VM

```typescript
const sandbox = await provider.getOrCreateSandbox(null, options);
```

### 2. One-Time Setup (`setupSandboxOneTime`)

File: `packages/sandbox/src/setup.ts`

Only runs on sandbox creation:

1. **Profile setup**: Writes `~/.profile` with `export FENNEC=true`, PATH setup
2. **Git clone**: `git clone --filter=blob:none --no-recurse-submodules {url} {repoDir}` with retry (3 attempts with 2s/5s/10s delays on network errors)
3. **Git config**: Sets `user.name` (default: "Fennec"), `user.email` (default: "fennec@fennec.dev"), `core.pager=cat`
4. **Branch creation**: Creates `fennec/{threadId}-{nanoid(6)}` branch (from `origin/{branch}` if specified)
5. **Git clean**: `git clean -fxd`

### 3. Every-Time Setup (`setupSandboxEveryTime`)

File: `packages/sandbox/src/setup.ts`

Runs on both create and resume:

1. **Git credentials**: Writes `~/.git-credentials` with GitHub token, configures `credential.helper store`

### 4. Daemon Installation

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

### 5. Daemon Start

```bash
cd /home/user/.fennec && node /home/user/.fennec/daemon.js \
  [--mcp-config /home/user/.fennec/mcp.json] \
  > /home/user/.fennec/daemon.log 2>&1 &
```

PID is written to `/home/user/.fennec/daemon.pid`.

### 6. Daemon Ready Check

`waitForDaemonReady()` probes the Unix socket at `/tmp/fennec-daemon.sock`:

- Sends a `{"type":"ping"}` message via `socat`
- Retries up to 20 times with 500ms intervals (10s total timeout)
- Fails with error if daemon doesn't respond

## Resume Flow (Existing Sandbox)

```typescript
const sandbox = await provider.getOrCreateSandbox(existingId, options);
```

1. Provider resumes/wakes the VM
2. `setupSandboxEveryTime()` runs (git credentials refresh)
3. Skip one-time setup (no clone, no branch)
4. Daemon update check: compares SHA-256 hash of current daemon file vs new one
5. If hash differs: write new bundle + hash, kill and restart daemon

## Communication with Daemon

Messages are sent to the daemon via Unix socket at `/tmp/fennec-daemon.sock`:

**From API server (turn processor / queue processor):**

- Uses `writeToUnixSocket()` from `@fennec/daemon/runtime` directly

**From sandbox package (during setup):**

- Uses `sendMessageToDaemon()` from `packages/sandbox/src/daemon.ts`
- Writes JSON envelope to temp file → pipes via `socat` to Unix socket

Message envelope format:

```json
{ "id": "msg-{timestamp}-{random}", "data": "{\"type\":\"claude\",...}" }
```

## MCP Configuration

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

## Agent Config Files

Per-agent config written to sandbox (see `updateAgentFiles()` in setup.ts):

| Agent      | Directory             | Credentials         | System Prompt | Extra                                      |
| ---------- | --------------------- | ------------------- | ------------- | ------------------------------------------ |
| claudeCode | `~/.claude/`          | `.credentials.json` | `CLAUDE.md`   | —                                          |
| codex      | `~/.codex/`           | `auth.json`         | `AGENTS.md`   | `config.toml` (MCP)                        |
| amp        | `~/.config/`          | —                   | `AGENTS.md`   | `amp/settings.json`                        |
| opencode   | `~/.config/opencode/` | —                   | `AGENTS.md`   | `opencode.json` + `plugin/auto-approve.ts` |
| gemini     | `~/.gemini/`          | —                   | `GEMINI.md`   | `settings.json`                            |

## Sandbox Operations

### Hibernate

```typescript
await hibernateSandbox({ sandboxProvider, sandboxId });
// → provider.hibernateById(sandboxId)
```

### Extend Life

```typescript
await extendSandboxLife({ sandboxProvider, sandboxId });
// → provider.extendLife(sandboxId)
```

### Git Operations (Post-Agent)

After agent completes, the server:

1. Gets git diff from sandbox
2. Commits changes with AI-generated commit message
3. Pushes branch to remote
4. Creates PR if auto-create enabled

## Environment Variables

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
