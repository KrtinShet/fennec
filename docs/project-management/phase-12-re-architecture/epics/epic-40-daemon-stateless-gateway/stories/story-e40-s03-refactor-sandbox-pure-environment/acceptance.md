# E40-S03 Acceptance Criteria

- [x] `docker run --rm fennec-sandbox-base ps aux` shows no daemon process running at container startup
- [x] `SandboxProvider` interface has no `setupDaemon()` method
- [x] `ISandboxSession` has no `socketPath` or `daemonPid` fields
- [x] `getExecEndpoint()` is implemented in Docker, E2B, and Mock providers
- [x] `DAEMON_SECRET` is NOT in the env vars passed into any sandbox provider
- [x] `GetOrCreateSandboxResult` includes `sandboxExecEndpoint` field
- [x] `apps/api/src/services/sandbox-manager.ts` does not call any daemon setup function
- [x] `pnpm typecheck` passes
- [x] `pnpm test` passes (all sandbox tests updated to new interface)
- [x] Existing daemon-independent tests in `packages/sandbox/` still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
