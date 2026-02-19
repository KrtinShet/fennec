# E42-S02 - Thread History Compiler

## Overview

- Epic: [E42 - Context Compilation Pipeline](../../README.md)
- Sprint: SPR-22
- Status: Done

## Goal

Build a thread history compiler that extracts and ranks relevant thread messages with recency/relevance scoring, producing `ContextFragment[]` for the pipeline. Must handle long conversation histories by scoring and selecting the most relevant messages within a token budget.

## Deliverables

- Thread history extraction service that queries messages for a given thread
- Recency scoring algorithm (exponential decay based on message age)
- Relevance scoring based on message role, mentions of task entities, and user intent
- Message deduplication and summarization of older message groups
- Fragment output conforming to `ContextFragment` type

## Dependencies

- E42-S01 (Context Schema & Types) — needs `ContextFragment` and `ContextSource` types

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)

## Verification Snapshot (2026-02-19)

- Implemented in: `apps/api/src/services/context-pipeline/thread-history-compiler.ts`
- Tests: `apps/api/src/__tests__/context-pipeline/thread-history-compiler.test.ts` — 23 tests passing
- Typecheck: clean
- Acceptance: all criteria verified
