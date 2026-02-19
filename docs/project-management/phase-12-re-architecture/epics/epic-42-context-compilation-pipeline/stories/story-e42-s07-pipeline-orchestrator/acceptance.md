# E42-S07 Acceptance Criteria

- [ ] Orchestrator produces a complete `ContextPacket` from thread, codebase, and workspace sources
- [ ] Source compilers run in parallel for performance
- [ ] Cache is checked before compilation and populated after
- [ ] Budget enforcement applies across all assembled fragments
- [ ] Telemetry includes timing per stage, token breakdown, and cache status
- [ ] Existing `compileContext()` call sites are migrated to the new orchestrator
- [ ] Feature flag allows toggling between old and new pipeline
- [ ] Individual source failures degrade gracefully (other sources still included)
- [ ] Integration tests cover the full pipeline path including cache hit/miss
- [ ] All existing tests still pass after migration
