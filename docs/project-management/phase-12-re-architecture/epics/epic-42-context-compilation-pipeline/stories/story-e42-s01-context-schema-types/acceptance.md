# E42-S01 Acceptance Criteria

- [x] All context pipeline types are defined in `packages/types/src/context-pipeline.types.ts`
- [x] Types are exported from `packages/types/src/index.ts`
- [x] `ContextPacket` includes fragments, total token count, cache key, and telemetry
- [x] `TokenBudget` supports per-source allocations with priority weights
- [x] `PipelineConfig` has sensible defaults exported as a constant
- [x] `packages/types` builds cleanly with `pnpm --filter @fennec/types build`
- [x] No circular dependencies introduced between types
