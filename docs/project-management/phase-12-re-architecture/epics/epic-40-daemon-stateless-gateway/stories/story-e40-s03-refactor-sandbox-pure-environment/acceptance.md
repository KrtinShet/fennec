# E40-S03 Acceptance Criteria

- [ ] `docker run --rm fennec-sandbox-base ps aux` shows no daemon process running at container startup
- [ ] `SandboxProvider` interface has no `setupDaemon()` method
- [ ] `ISandboxSession` has no `socketPath` or `daemonPid` fields
- [ ] `getExecEndpoint()` is implemented in Docker, E2B, and Mock providers
- [ ] `DAEMON_SECRET` is NOT in the env vars passed into any sandbox provider
- [ ] `GetOrCreateSandboxResult` includes `sandboxExecEndpoint` field
- [ ] `apps/api/src/services/sandbox-manager.ts` does not call any daemon setup function
- [ ] `pnpm typecheck` passes
- [ ] `pnpm test` passes (all sandbox tests updated to new interface)
- [ ] Existing daemon-independent tests in `packages/sandbox/` still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
