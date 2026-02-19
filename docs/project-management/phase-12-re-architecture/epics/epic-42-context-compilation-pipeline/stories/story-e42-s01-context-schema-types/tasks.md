# E42-S01 Task Breakdown

## T1. Define ContextSource enum and ContextFragment type

- [ ] Create `packages/types/src/context-pipeline.types.ts`
- [ ] Define `ContextSource` union type: `'thread_history' | 'codebase' | 'workspace_settings' | 'task_details'`
- [ ] Define `ContextFragment` interface with fields: `source`, `content`, `tokenCount`, `relevanceScore`, `metadata`
- [ ] Export from `packages/types/src/index.ts`

## T2. Define TokenBudget and PipelineConfig types

- [ ] Define `TokenBudget` interface with per-source allocations and priority weights
- [ ] Define `TruncationStrategy` union: `'priority_drop' | 'tail_truncate' | 'summarize'`
- [ ] Define `PipelineConfig` interface with budget ratios, cache TTL, max tokens, truncation strategy
- [ ] Add sensible defaults as a `DEFAULT_PIPELINE_CONFIG` constant

## T3. Define ContextPacket type

- [ ] Define `ContextPacket` interface as the pipeline's final output
- [ ] Include fields: `fragments[]`, `totalTokens`, `budgetUsed`, `cacheKey`, `compiledAt`, `telemetry`
- [ ] Define `ContextTelemetry` interface for timing and token breakdown per source

## T4. Define pipeline stage interfaces

- [ ] Define `ContextCompiler<T>` generic interface for each pipeline stage
- [ ] Define `CompilerInput` and `CompilerOutput` types for stage chaining
- [ ] Ensure all stages share a consistent error type (`ContextCompilationError`)

---

Total Estimate: 4 hours
