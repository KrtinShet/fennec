# E42-S01 Acceptance Criteria

- [ ] All context pipeline types are defined in `packages/types/src/context-pipeline.types.ts`
- [ ] Types are exported from `packages/types/src/index.ts`
- [ ] `ContextPacket` includes fragments, total token count, cache key, and telemetry
- [ ] `TokenBudget` supports per-source allocations with priority weights
- [ ] `PipelineConfig` has sensible defaults exported as a constant
- [ ] `packages/types` builds cleanly with `pnpm --filter @fennec/types build`
- [ ] No circular dependencies introduced between types
