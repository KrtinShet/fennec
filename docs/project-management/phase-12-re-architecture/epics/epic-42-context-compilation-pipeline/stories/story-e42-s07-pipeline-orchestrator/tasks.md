# E42-S07 Task Breakdown

## T1. Build pipeline orchestrator

- [x] Create `apps/api/src/services/context-pipeline/orchestrator.ts`
- [x] Accept `ContextRequest` (threadId, taskId, workspaceId, projectId, config overrides)
- [x] Check cache first — return cached `ContextPacket` on hit
- [x] On cache miss, invoke source compilers in parallel (thread, codebase, workspace)

## T2. Compose fragments and enforce budget

- [x] Merge all source fragments into a single `ContextFragment[]`
- [x] Pass merged fragments through the token budget enforcer
- [x] Assemble final `ContextPacket` with all metadata fields populated
- [x] Store result in cache for subsequent requests

## T3. Implement telemetry collection

- [x] Time each pipeline stage (source compilation, budget enforcement, cache operations)
- [x] Record token breakdown per source in `ContextTelemetry`
- [x] Record cache hit/miss status and latency
- [x] Emit telemetry as structured log and include in `ContextPacket`

## T4. Wire into existing call sites

- [x] Replace existing `compileContext()` calls with the new orchestrator
- [x] Maintain backward-compatible function signature during migration
- [x] Add feature flag to toggle between old and new pipeline
- [x] Deprecate old `context-compiler.ts` with migration notes

## T5. Write integration tests

- [x] Test full pipeline with mock source data (thread + codebase + workspace)
- [x] Test cache hit path returns identical output without recompilation
- [x] Test budget enforcement across all sources combined
- [x] Test telemetry output contains all expected fields
- [x] Test error handling when individual sources fail (graceful degradation)

---

Total Estimate: 10 hours
