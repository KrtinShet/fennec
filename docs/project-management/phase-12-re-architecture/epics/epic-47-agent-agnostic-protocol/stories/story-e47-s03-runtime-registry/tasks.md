# E47-S03 Task Breakdown

## T1. Refactor RuntimeRegistry

- [ ] Refactor existing `packages/daemon/src/registry.ts` to use `AgentRuntime` interface instead of `IAgentAdapter`
- [ ] Change registration to accept factory functions: `(config: RuntimeConfig) => AgentRuntime`
- [ ] Add `resolve(agentType: AgentType): AgentRuntime` that instantiates the runtime for a given type
- [ ] Add `listAvailable(): AgentType[]` to enumerate registered runtimes

## T2. Implement workspace-scoped configuration

- [ ] Define `WorkspaceRuntimeConfig` type: which agent types are enabled per workspace
- [ ] Add `resolveForWorkspace(workspaceId: string, agentType: AgentType): AgentRuntime` that checks workspace config
- [ ] Default to all registered runtimes if no workspace-specific config exists
- [ ] Store workspace runtime config in database (extend workspace settings schema)

## T3. Implement fallback logic

- [ ] If requested `agentType` is not registered, fall back to `claude` with a warning log
- [ ] If no runtimes are registered, throw a clear error during daemon startup
- [ ] Add health check: `registry.healthCheck()` verifies all registered runtimes can spawn

## T4. Register all existing adapters

- [ ] Register `ClaudeCliAdapter` (from E47-S02) as `claude` runtime
- [ ] Register stub adapters for `gemini`, `codex`, `amp`, `opencode` (existing adapters wrapped in protocol interface)
- [ ] Verify registry returns correct adapter for each agent type

## T5. Write registry unit tests

- [ ] Test registration and resolution for multiple runtimes
- [ ] Test fallback behavior when requested runtime is unavailable
- [ ] Test workspace-scoped resolution
- [ ] Test health check with healthy and unhealthy runtimes

---

Total Estimate: 6 hours (1.5 days)
