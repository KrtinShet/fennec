# E47-S03 Acceptance Criteria

- [ ] `RuntimeRegistry` uses `AgentRuntime` interface for all registered adapters
- [ ] `resolve(agentType)` returns the correct runtime for each registered type
- [ ] Workspace-scoped configuration controls which runtimes are available
- [ ] Fallback to Claude CLI works when requested runtime is unavailable
- [ ] `listAvailable()` returns all registered runtime types
- [ ] Unit tests cover registration, resolution, fallback, and workspace scoping
- [ ] `pnpm typecheck` passes cleanly
- [ ] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
