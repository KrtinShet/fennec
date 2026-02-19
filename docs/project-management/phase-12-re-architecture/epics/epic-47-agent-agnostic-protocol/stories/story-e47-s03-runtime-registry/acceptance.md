# E47-S03 Acceptance Criteria

- [x] `RuntimeRegistry` uses `AgentRuntime` interface for all registered adapters
- [x] `resolve(agentType)` returns the correct runtime for each registered type
- [x] Workspace-scoped configuration controls which runtimes are available
- [x] Fallback to Claude CLI works when requested runtime is unavailable
- [x] `listAvailable()` returns all registered runtime types
- [x] Unit tests cover registration, resolution, fallback, and workspace scoping
- [x] `pnpm typecheck` passes cleanly
- [x] All existing tests still pass

## Verification Notes

- Capture evidence links (PR, screenshots, logs, test reports).
- Mark criteria done only after review and demo sign-off.
