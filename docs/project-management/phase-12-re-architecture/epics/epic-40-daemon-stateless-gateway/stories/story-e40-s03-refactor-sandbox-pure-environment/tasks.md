# E40-S03 Task Breakdown

## T1. Strip Daemon from Docker Base Image

- [x] Open `containers/base/Dockerfile` — remove any `COPY daemon.mjs` or daemon installation steps
- [x] Remove `ENTRYPOINT` or `CMD` lines that start the daemon process inside the container
- [x] Remove `daemon.mjs` from `containers/base/` build context if present
- [x] Remove IPC socket directory setup (`mkdir /tmp/daemon-socket` or similar)
- [x] Keep: git, node, pnpm, python, build tools, `WORKDIR /workspace`
- [x] Rebuild image locally and verify no daemon process starts: `docker run --rm <image> ps aux | grep daemon` should return nothing

## T2. Update SandboxProvider Interface

- [x] Open `packages/sandbox/src/types.ts` — locate `SandboxProvider` interface and `ISandboxSession` interface
- [x] Remove `setupDaemon(sessionId: string, daemonToken: string): Promise<void>` from interface if it exists (or equivalent method)
- [x] Remove any daemon-socket or daemon-IPC related fields from `ISandboxSession` (e.g., `socketPath`, `daemonPid`)
- [x] Add `getExecEndpoint(): string` — returns the address the gateway uses to exec commands in this sandbox (Docker exec container ID, E2B sandbox ID, etc.)
- [x] Update `packages/sandbox/src/index.ts` exports accordingly

## T3. Update Docker Provider

- [x] Open `packages/sandbox/src/providers/docker.ts`
- [x] Remove `setupDaemon()` implementation — the Docker provider no longer copies or starts daemon.mjs inside the container
- [x] Remove any `writeToUnixSocket` or daemon-path setup from `setupSandboxOneTime()` / `setupSandboxEveryTime()`
- [x] Update `getExecEndpoint()` to return the container ID (used by gateway to `docker exec` commands into the container)
- [x] Verify `hibernateSandbox()` still works correctly — it should stop the container without waiting for a daemon process to exit

## T4. Update E2B Provider

- [x] Open `packages/sandbox/src/providers/e2b.ts`
- [x] Remove any steps that install or start the daemon inside the E2B sandbox
- [x] Remove `DAEMON_SECRET` from env vars passed into E2B sandbox template
- [x] Update `getExecEndpoint()` to return the E2B sandbox ID (gateway uses E2B SDK `sandbox.commands.run()` to exec)
- [x] Update E2B template configuration to use the stripped base image

## T5. Update Mock Provider

- [x] Open `packages/sandbox/src/providers/mock.ts`
- [x] Remove any mock `setupDaemon()` implementation
- [x] Add stub `getExecEndpoint()` returning `'mock-sandbox-id'`
- [x] Ensure mock provider still satisfies the updated `SandboxProvider` interface

## T6. Update sandbox-manager.ts

- [x] Open `apps/api/src/services/sandbox-manager.ts`
- [x] Remove any call to `setupDaemon()` or daemon-related setup in `setupSandboxOneTime()` / `setupSandboxEveryTime()` flows
- [x] Remove `DAEMON_SECRET` from env vars assembled in `getSandboxEnv()` if it was being passed into the sandbox
- [x] Ensure `getOrCreateSandboxForThread()` returns `sandboxExecEndpoint` (from `getExecEndpoint()`) so gateway can use it
- [x] Update `GetOrCreateSandboxResult` type in `apps/api/src/services/types.ts` to include `sandboxExecEndpoint: string`

## T7. Verify Build and Tests

- [x] `pnpm typecheck` — passes across all packages after interface change
- [x] `pnpm test` — existing sandbox unit tests pass (update mocks as needed)
- [x] Docker image builds cleanly: `docker build -t fennec-sandbox-base containers/base/`

---

Total Estimate: 2 days
