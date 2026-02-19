# E42-S01 - Context Schema & Types

## Overview

- Epic: [E42 - Context Compilation Pipeline](../../README.md)
- Sprint: SPR-22
- Status: Done

## Goal

Define the core type system for the context compilation pipeline: `ContextPacket`, `ContextSource`, `TokenBudget`, and all supporting interfaces in `packages/types`. These types form the contract between all pipeline stages.

## Deliverables

- `ContextPacket` type — the final assembled context with metadata and token counts
- `ContextSource` enum/union — identifies each context source (thread_history, codebase, workspace, task)
- `TokenBudget` type — per-source token allocations with priority weights
- `ContextFragment` type — individual content fragment with source, tokens, and relevance score
- `PipelineConfig` type — configuration for budget ratios, cache TTL, truncation strategy

## Dependencies

- None (foundation story)

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)

## Verification Snapshot (2026-02-19)

- Implemented in: `packages/types/src/context-pipeline.types.ts`
- Exported from: `packages/types/src/index.ts`
- Typecheck: `pnpm --filter @fennec/types typecheck` — clean
- Acceptance: all criteria verified
