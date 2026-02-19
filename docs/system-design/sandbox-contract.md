# Sandbox Environment Contract

**Related**: [Daemon Gateway Architecture](./daemon-gateway-architecture.md)
**Epic**: E40 — Daemon as Stateless Gateway
**Status**: Implemented — sandbox lifecycle updated for external gateway architecture

---

## Overview

With the daemon extracted to an external gateway service, sandboxes become **pure execution environments**. This document defines exactly what a sandbox must provide and what it no longer includes.

## What the Sandbox MUST Provide

### Filesystem

| Path         | Description                                                    |
| ------------ | -------------------------------------------------------------- |
| `/workspace` | Writable project directory. Git repo cloned here during setup. |
| `/home/user` | User home directory. Writable.                                 |
| `/tmp`       | Temporary directory. Writable.                                 |

The gateway accesses the sandbox filesystem via:

- **Docker (local dev)**: `docker exec` to run commands, `docker cp` for file transfer
- **E2B (production)**: E2B SDK API (`runCommand`, `readTextFile`, `writeTextFile`)

### Installed Software

| Software       | Required Version | Purpose                         |
| -------------- | ---------------- | ------------------------------- |
| `git`          | 2.x+             | Repository operations           |
| `node`         | 20.x+            | Running build scripts, npm/pnpm |
| `python3`      | 3.10+            | Python project support          |
| `pnpm` / `npm` | Latest           | Package management              |
| `bash`         | 5.x+             | Shell scripting                 |

### Environment Variables (Set by Gateway)

These are injected by the gateway when executing commands inside the sandbox. They are **not** baked into the sandbox image.

| Variable         | Source                         | Description                          |
| ---------------- | ------------------------------ | ------------------------------------ |
| `GITHUB_TOKEN`   | Workspace credentials          | Git authentication for private repos |
| `REPO_URL`       | Project configuration          | Repository URL to clone              |
| `BRANCH`         | Project configuration          | Git branch to checkout               |
| Custom user vars | Workspace environment settings | User-defined environment variables   |

**Important**: The gateway passes these as process environment variables when executing commands. The sandbox image itself has no knowledge of these values.

## What the Sandbox NO LONGER Provides

The following items existed in the pre-gateway architecture and are now **removed**:

### Removed: Daemon Process

| Item               | Previous Location                | Status                                          |
| ------------------ | -------------------------------- | ----------------------------------------------- |
| `daemon.js` bundle | `/home/user/.fennec/daemon.js`   | **Removed** — daemon runs externally            |
| `daemon.pid`       | `/home/user/.fennec/daemon.pid`  | **Removed** — no daemon process in sandbox      |
| `daemon.log`       | `/home/user/.fennec/daemon.log`  | **Removed** — gateway has its own logging       |
| `daemon.hash`      | `/home/user/.fennec/daemon.hash` | **Removed** — no bundle update detection needed |

### Removed: IPC Socket

| Item               | Previous Location         | Status                                                          |
| ------------------ | ------------------------- | --------------------------------------------------------------- |
| Unix socket        | `/tmp/fennec-daemon.sock` | **Removed** — no IPC between API and sandbox                    |
| `socat` dependency | System package            | **No longer required** — was only used for socket communication |

### Removed: Environment Variables

| Variable            | Status                                                                    |
| ------------------- | ------------------------------------------------------------------------- |
| `DAEMON_SECRET`     | **Removed from sandbox** — auth moves to gateway HTTP headers             |
| `DAEMON_TOKEN`      | **Removed from sandbox** — was passed to agent process by internal daemon |
| `CLAUDE_CONFIG_DIR` | **Removed from sandbox** — gateway manages Claude CLI config externally   |

### Removed: MCP Configuration Inside Sandbox

| Item             | Previous Location                   | Status                                                              |
| ---------------- | ----------------------------------- | ------------------------------------------------------------------- |
| `mcp.json`       | `/home/user/.fennec/mcp.json`       | **Removed** — MCP config passed by gateway via CLI flags            |
| `mcp-server.mjs` | `/home/user/.fennec/mcp-server.mjs` | **Removed** — MCP server runs alongside gateway, not inside sandbox |

## Gateway-to-Sandbox Connection Mechanism

### Docker (Local Development)

```
Gateway ──docker exec──► Container
```

- **Command execution**: `docker exec <container-id> <command>`
- **File read**: `docker exec <container-id> cat <path>`
- **File write**: `docker cp` or `docker exec ... tee`
- **No SSH required**: Docker exec provides direct access
- **No port mapping needed**: Gateway connects via Docker daemon API

### E2B (Cloud Production)

```
Gateway ──E2B SDK API──► E2B Sandbox Instance
```

- **Command execution**: `sandbox.runCommand(command, options)`
- **File read**: `sandbox.readTextFile(path)`
- **File write**: `sandbox.writeTextFile(path, content)`
- **No SSH required**: E2B SDK handles connectivity
- **Timeout**: 30 second default execution timeout

### Daytona (Future)

```
Gateway ──Daytona API──► Daytona Workspace
```

- Follows same pattern as E2B: SDK-based command execution and file I/O
- Specific integration to be defined when Daytona support is added

## Sandbox Lifecycle (New)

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

## Sandbox Image Requirements

The sandbox Docker image (at `containers/base/`) should be simplified:

### Keep

- Base OS (Ubuntu/Debian)
- git, node, python3, bash
- Package managers (pnpm, npm, pip)
- User account setup (`/home/user`)
- Working directory at `/workspace`

### Remove

- Node.js daemon startup script
- socat package (was needed for Unix socket probing)
- Any daemon-related configuration files
- `DAEMON_SECRET` in container environment
