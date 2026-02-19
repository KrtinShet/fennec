# E40-S03 Task Breakdown

## T1. Strip Daemon from Docker Base Image

- [ ] Open `containers/base/Dockerfile` — remove any `COPY daemon.mjs` or daemon installation steps
- [ ] Remove `ENTRYPOINT` or `CMD` lines that start the daemon process inside the container
- [ ] Remove `daemon.mjs` from `containers/base/` build context if present
- [ ] Remove IPC socket directory setup (`mkdir /tmp/daemon-socket` or similar)
- [ ] Keep: git, node, pnpm, python, build tools, `WORKDIR /workspace`
- [ ] Rebuild image locally and verify no daemon process starts: `docker run --rm <image> ps aux | grep daemon` should return nothing

## T2. Update SandboxProvider Interface

- [ ] Open `packages/sandbox/src/types.ts` — locate `SandboxProvider` interface and `ISandboxSession` interface
- [ ] Remove `setupDaemon(sessionId: string, daemonToken: string): Promise<void>` from interface if it exists (or equivalent method)
- [ ] Remove any daemon-socket or daemon-IPC related fields from `ISandboxSession` (e.g., `socketPath`, `daemonPid`)
- [ ] Add `getExecEndpoint(): string` — returns the address the gateway uses to exec commands in this sandbox (Docker exec container ID, E2B sandbox ID, etc.)
- [ ] Update `packages/sandbox/src/index.ts` exports accordingly

## T3. Update Docker Provider

- [ ] Open `packages/sandbox/src/providers/docker.ts`
- [ ] Remove `setupDaemon()` implementation — the Docker provider no longer copies or starts daemon.mjs inside the container
- [ ] Remove any `writeToUnixSocket` or daemon-path setup from `setupSandboxOneTime()` / `setupSandboxEveryTime()`
- [ ] Update `getExecEndpoint()` to return the container ID (used by gateway to `docker exec` commands into the container)
- [ ] Verify `hibernateSandbox()` still works correctly — it should stop the container without waiting for a daemon process to exit

## T4. Update E2B Provider

- [ ] Open `packages/sandbox/src/providers/e2b.ts`
- [ ] Remove any steps that install or start the daemon inside the E2B sandbox
- [ ] Remove `DAEMON_SECRET` from env vars passed into E2B sandbox template
- [ ] Update `getExecEndpoint()` to return the E2B sandbox ID (gateway uses E2B SDK `sandbox.commands.run()` to exec)
- [ ] Update E2B template configuration to use the stripped base image

## T5. Update Mock Provider

- [ ] Open `packages/sandbox/src/providers/mock.ts`
- [ ] Remove any mock `setupDaemon()` implementation
- [ ] Add stub `getExecEndpoint()` returning `'mock-sandbox-id'`
- [ ] Ensure mock provider still satisfies the updated `SandboxProvider` interface

## T6. Update sandbox-manager.ts

- [ ] Open `apps/api/src/services/sandbox-manager.ts`
- [ ] Remove any call to `setupDaemon()` or daemon-related setup in `setupSandboxOneTime()` / `setupSandboxEveryTime()` flows
- [ ] Remove `DAEMON_SECRET` from env vars assembled in `getSandboxEnv()` if it was being passed into the sandbox
- [ ] Ensure `getOrCreateSandboxForThread()` returns `sandboxExecEndpoint` (from `getExecEndpoint()`) so gateway can use it
- [ ] Update `GetOrCreateSandboxResult` type in `apps/api/src/services/types.ts` to include `sandboxExecEndpoint: string`

## T7. Verify Build and Tests

- [ ] `pnpm typecheck` — passes across all packages after interface change
- [ ] `pnpm test` — existing sandbox unit tests pass (update mocks as needed)
- [ ] Docker image builds cleanly: `docker build -t fennec-sandbox-base containers/base/`

---

Total Estimate: 2 days
