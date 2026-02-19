# E42-S04 Acceptance Criteria

- [ ] Workspace settings injector produces `ContextFragment[]` with `source: 'workspace_settings'`
- [ ] Workspace-level agent instructions are included in context
- [ ] Project-level overrides correctly narrow workspace defaults
- [ ] Tool allowlists are injected as structured fragments
- [ ] Missing or empty workspace settings produce no fragments (not errors)
- [ ] Output respects the workspace_settings token budget allocation
- [ ] Unit tests cover settings loading, override merging, and edge cases
