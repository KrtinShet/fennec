# E47-S03 Task Breakdown

## T1. Refactor RuntimeRegistry

- [x] Refactor existing `packages/daemon/src/registry.ts` to use `AgentRuntime` interface instead of `IAgentAdapter`
- [x] Change registration to accept factory functions: `(config: RuntimeConfig) => AgentRuntime`
- [x] Add `resolve(agentType: AgentType): AgentRuntime` that instantiates the runtime for a given type
- [x] Add `listAvailable(): AgentType[]` to enumerate registered runtimes

## T2. Implement workspace-scoped configuration

- [x] Define `WorkspaceRuntimeConfig` type: which agent types are enabled per workspace
- [x] Add `resolveForWorkspace(workspaceId: string, agentType: AgentType): AgentRuntime` that checks workspace config
- [x] Default to all registered runtimes if no workspace-specific config exists
- [x] Store workspace runtime config in database (extend workspace settings schema)

## T3. Implement fallback logic

- [x] If requested `agentType` is not registered, fall back to `claude` with a warning log
- [x] If no runtimes are registered, throw a clear error during daemon startup
- [x] Add health check: `registry.healthCheck()` verifies all registered runtimes can spawn

## T4. Register all existing adapters

- [x] Register `ClaudeCliAdapter` (from E47-S02) as `claude` runtime
- [x] Register stub adapters for `gemini`, `codex`, `amp`, `opencode` (existing adapters wrapped in protocol interface)
- [x] Verify registry returns correct adapter for each agent type

## T5. Write registry unit tests

- [x] Test registration and resolution for multiple runtimes
- [x] Test fallback behavior when requested runtime is unavailable
- [x] Test workspace-scoped resolution
- [x] Test health check with healthy and unhealthy runtimes

---

Total Estimate: 6 hours (1.5 days)
