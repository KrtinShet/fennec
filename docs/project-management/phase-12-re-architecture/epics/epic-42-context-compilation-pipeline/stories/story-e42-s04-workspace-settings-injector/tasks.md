# E42-S04 Task Breakdown

## T1. Build workspace config resolver

- [ ] Create `apps/api/src/services/context-pipeline/workspace-settings-injector.ts`
- [ ] Load workspace settings by workspaceId from the workspace domain service
- [ ] Resolve project-level overrides when a projectId is provided
- [ ] Merge workspace defaults with project overrides (project wins on conflict)

## T2. Implement agent instruction injection

- [ ] Extract workspace-level agent instructions (custom system prompts, persona)
- [ ] Extract coding standards, style guides, and conventions
- [ ] Format instructions as `ContextFragment` with appropriate metadata
- [ ] Support markdown and plain text instruction formats

## T3. Implement tool allowlist injection

- [ ] Load workspace tool configuration (allowed/denied tools per agent type)
- [ ] Format tool allowlist as a concise context fragment
- [ ] Include any tool-specific configuration parameters
- [ ] Handle case where no allowlist is configured (default: all tools allowed)

## T4. Write unit tests

- [ ] Test workspace settings loading and project override merging
- [ ] Test agent instruction formatting
- [ ] Test tool allowlist injection with various configurations
- [ ] Test edge cases: missing workspace, no overrides, empty settings

---

Total Estimate: 6 hours
