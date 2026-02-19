# E42-S04 Acceptance Criteria

- [x] Workspace settings injector produces `ContextFragment[]` with `source: 'workspace_settings'`
- [x] Workspace-level agent instructions are included in context
- [x] Project-level overrides correctly narrow workspace defaults
- [x] Tool allowlists are injected as structured fragments
- [x] Missing or empty workspace settings produce no fragments (not errors)
- [x] Output respects the workspace_settings token budget allocation
- [x] Unit tests cover settings loading, override merging, and edge cases
