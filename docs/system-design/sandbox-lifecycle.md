# Sandbox Lifecycle

> How sandboxes are created, configured, used, and torn down.
> Primary source: `packages/sandbox/src/`

## Provider Abstraction

File: `packages/sandbox/src/provider.ts`

```typescript
function getSandboxProvider(provider: SandboxProvider): ISandboxProvider {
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
  runCommand(command: string, options?): Promise<string>;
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
- **Daytona** — alternative cloud provider
- **Docker** — local development/testing
- **Mock** — unit tests

## Lifecycle Flow

```mermaid
stateDiagram-v2
    [*] --> Provisioning: getOrCreateSandbox(null)
    Provisioning --> ProvisioningDone: VM created
    ProvisioningDone --> CloningRepo: gitCloneRepo()
    CloningRepo --> InstallingAgent: setupSandboxOneTime()
    InstallingAgent --> InstallingSandboxScripts: installDaemon()
    InstallingSandboxScripts --> RunningSetupScript: terragon-setup.sh
    RunningSetupScript --> Running: Setup complete
    Running --> Running: Agent working
    Running --> Paused: Sandbox hibernated
    Paused --> Running: Resume (getOrCreateSandbox(id))

    state Running {
        [*] --> EveryTimeSetup: setupSandboxEveryTime()
        EveryTimeSetup --> DaemonRunning: Daemon active
        DaemonRunning --> AgentExecuting: Command received
        AgentExecuting --> DaemonRunning: Agent complete
    }
```

## Status Tracking

Stored in `thread.sandbox_status` and `thread.booting_substatus`:

```
sandbox_status: "provisioning" → "booting" → "running" → "paused" → "killed"

booting_substatus:
  "provisioning" → "provisioning-done" → "cloning-repo" →
  "installing-agent" → "installing-sandbox-scripts" →
  "running-setup-script" → "booting-done"
```

Status updates are pushed via `onStatusUpdate` callback → updates DB → broadcasts via PartyKit.

## Create Flow (New Sandbox)

File: `packages/sandbox/src/sandbox.ts` → `getOrCreateSandbox()`

### 1. Provision VM

```typescript
const sandbox = await provider.getOrCreateSandbox(null, options);
// → onStatusUpdate({ sandboxStatus: "booting", bootingStatus: "provisioning-done" })
```

### 2. Every-Time Setup (`setupSandboxEveryTime`)

File: `packages/sandbox/src/setup.ts:204-233`

Runs on both create and resume:

1. **Git credentials**: Writes `~/.git-credentials` with GitHub token
2. **Agent config files**: Updates credentials, system prompt, MCP config
3. **Daemon update**: Checks hash, updates if outdated (resume only)
4. **Daemon restart**: Restarts if not running (resume only)

### 3. One-Time Setup (`setupSandboxOneTime`)

File: `packages/sandbox/src/setup.ts:74-145`

Only runs on sandbox creation:

1. **Profile setup**: Writes `~/.profile` with `ulimit -c 0`
2. **Git clone**: `git clone --filter=blob:none --no-recurse-submodules --branch {base} https://github.com/{repo}.git {repoDir}`
3. **Git config**: Sets user.name, user.email, core.pager=cat
4. **Branch creation**: Creates unique branch `{smartName}-{hash}` (or checks out existing)
5. **Git clean**: `git clean -fxd`
6. **Daemon install** (parallel with setup script):
   - Write daemon binary to `/tmp/terragon-daemon.mjs`
   - Write MCP server to `/tmp/terry-mcp-server.mjs`
   - Write MCP config JSON
   - Start daemon process (background)
   - Wait for daemon ready (ping check, 20 attempts × 500ms)
7. **Setup script**: Run `terragon-setup.sh` (or custom script) with timeout

## Resume Flow (Existing Sandbox)

```typescript
const sandbox = await provider.getOrCreateSandbox(existingId, options);
```

1. Provider resumes/wakes the VM
2. `setupSandboxEveryTime()` runs (git creds, agent config, daemon check)
3. Skip one-time setup (no clone, no branch, no daemon install)
4. If `fastResume` option: skip agent config and daemon update too

## Daemon Installation

File: `packages/sandbox/src/daemon.ts`

### Files Written

| File                        | Content                                         |
| --------------------------- | ----------------------------------------------- |
| `/tmp/terragon-daemon.mjs`  | Bundled daemon binary (from `packages/bundled`) |
| `/tmp/terry-mcp-server.mjs` | Bundled MCP server                              |
| `/tmp/mcp-server.json`      | Merged MCP config (user + built-in terry)       |
| `/tmp/terragon-daemon.log`  | Daemon stdout/stderr                            |

### Daemon Start Command

```bash
node /tmp/terragon-daemon.mjs \
  --output-format json \
  -u {publicUrl} \
  --mcp-config-path /tmp/mcp-server.json \
  >> /tmp/terragon-daemon.log 2>&1
```

Environment vars passed: user env vars, `GH_TOKEN`, agent credentials, `BASH_MAX_TIMEOUT_MS=60000`, `TERRAGON_FEATURE_FLAGS`

### Daemon Update Check

On resume, compares SHA-256 hash of current daemon file vs new one. If different:

1. Kill existing daemon
2. Remove old files
3. Install new daemon

### Communication with Daemon

Messages sent via writing JSON to temp file → piping to daemon's `--write` mode:

```bash
timeout 5s cat /tmp/terragon-msg-{ts}.json | node /tmp/terragon-daemon.mjs --write --timeout=5000
```

## Setup Script

File: `packages/sandbox/src/setup.ts` → `runSetupScript()`

1. Checks for `terragon-setup.sh` in repo root (or uses custom script from environment settings)
2. Runs with timeout (`terragonSetupScriptTimeoutMs`)
3. Environment includes: user env vars, `GH_TOKEN`, agent credentials, `CI=true`, `TERM=xterm`
4. Stdout/stderr captured and reported on failure
5. Git status logged before and after for debugging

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
function getEnv({ userEnv, githubAccessToken, agentCredentials, overrides }) {
  return {
    TERRAGON: "true", // Indicates running in Terragon sandbox
    GH_TOKEN: githubAccessToken, // Default GitHub token
    ...userEnv, // User-defined env vars (override defaults)
    ...agentCredentials, // Agent API keys
    ...overrides, // CI=true, TERM=xterm, etc
  };
}
```

## Fennec-v2 Notes

- The provider abstraction is clean — lift the interface, implement providers as needed
- E2B is the production standard but consider alternatives for cost
- The daemon installation pattern (bundled binary written to /tmp) is practical
- Setup script convention (`terragon-setup.sh` → `fennec-setup.sh`) is user-friendly
- Consider container images with pre-installed tools to reduce boot time
- The blobless clone (`--filter=blob:none`) is important for large repos
