# E42-S04 Task Breakdown

## T1. Build workspace config resolver

- [x] Create `apps/api/src/services/context-pipeline/workspace-settings-injector.ts`
- [x] Load workspace settings by workspaceId from the workspace domain service
- [x] Resolve project-level overrides when a projectId is provided
- [x] Merge workspace defaults with project overrides (project wins on conflict)

## T2. Implement agent instruction injection

- [x] Extract workspace-level agent instructions (custom system prompts, persona)
- [x] Extract coding standards, style guides, and conventions
- [x] Format instructions as `ContextFragment` with appropriate metadata
- [x] Support markdown and plain text instruction formats

## T3. Implement tool allowlist injection

- [x] Load workspace tool configuration (allowed/denied tools per agent type)
- [x] Format tool allowlist as a concise context fragment
- [x] Include any tool-specific configuration parameters
- [x] Handle case where no allowlist is configured (default: all tools allowed)

## T4. Write unit tests

- [x] Test workspace settings loading and project override merging
- [x] Test agent instruction formatting
- [x] Test tool allowlist injection with various configurations
- [x] Test edge cases: missing workspace, no overrides, empty settings

---

Total Estimate: 6 hours
