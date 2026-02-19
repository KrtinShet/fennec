# E42-S07 Task Breakdown

## T1. Build pipeline orchestrator

- [ ] Create `apps/api/src/services/context-pipeline/orchestrator.ts`
- [ ] Accept `ContextRequest` (threadId, taskId, workspaceId, projectId, config overrides)
- [ ] Check cache first — return cached `ContextPacket` on hit
- [ ] On cache miss, invoke source compilers in parallel (thread, codebase, workspace)

## T2. Compose fragments and enforce budget

- [ ] Merge all source fragments into a single `ContextFragment[]`
- [ ] Pass merged fragments through the token budget enforcer
- [ ] Assemble final `ContextPacket` with all metadata fields populated
- [ ] Store result in cache for subsequent requests

## T3. Implement telemetry collection

- [ ] Time each pipeline stage (source compilation, budget enforcement, cache operations)
- [ ] Record token breakdown per source in `ContextTelemetry`
- [ ] Record cache hit/miss status and latency
- [ ] Emit telemetry as structured log and include in `ContextPacket`

## T4. Wire into existing call sites

- [ ] Replace existing `compileContext()` calls with the new orchestrator
- [ ] Maintain backward-compatible function signature during migration
- [ ] Add feature flag to toggle between old and new pipeline
- [ ] Deprecate old `context-compiler.ts` with migration notes

## T5. Write integration tests

- [ ] Test full pipeline with mock source data (thread + codebase + workspace)
- [ ] Test cache hit path returns identical output without recompilation
- [ ] Test budget enforcement across all sources combined
- [ ] Test telemetry output contains all expected fields
- [ ] Test error handling when individual sources fail (graceful degradation)

---

Total Estimate: 10 hours
