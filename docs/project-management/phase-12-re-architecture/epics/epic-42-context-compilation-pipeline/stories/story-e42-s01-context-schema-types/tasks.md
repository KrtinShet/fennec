# E42-S01 Task Breakdown

## T1. Define ContextSource enum and ContextFragment type

- [x] Create `packages/types/src/context-pipeline.types.ts`
- [x] Define `ContextSource` union type: `'thread_history' | 'codebase' | 'workspace_settings' | 'task_details'`
- [x] Define `ContextFragment` interface with fields: `source`, `content`, `tokenCount`, `relevanceScore`, `metadata`
- [x] Export from `packages/types/src/index.ts`

## T2. Define TokenBudget and PipelineConfig types

- [x] Define `TokenBudget` interface with per-source allocations and priority weights
- [x] Define `TruncationStrategy` union: `'priority_drop' | 'tail_truncate' | 'summarize'`
- [x] Define `PipelineConfig` interface with budget ratios, cache TTL, max tokens, truncation strategy
- [x] Add sensible defaults as a `DEFAULT_PIPELINE_CONFIG` constant

## T3. Define ContextPacket type

- [x] Define `ContextPacket` interface as the pipeline's final output
- [x] Include fields: `fragments[]`, `totalTokens`, `budgetUsed`, `cacheKey`, `compiledAt`, `telemetry`
- [x] Define `ContextTelemetry` interface for timing and token breakdown per source

## T4. Define pipeline stage interfaces

- [x] Define `ContextCompiler<T>` generic interface for each pipeline stage
- [x] Define `CompilerInput` and `CompilerOutput` types for stage chaining
- [x] Ensure all stages share a consistent error type (`ContextCompilationError`)

---

Total Estimate: 4 hours
