# E42-S05 - Token Budget Enforcer

## Overview

- Epic: [E42 - Context Compilation Pipeline](../../README.md)
- Sprint: SPR-22
- Status: Done

## Goal

Build a token budget enforcer that applies hard cap enforcement with priority-based truncation across all context sources. Ensures the final assembled context never exceeds the model's context window while maximizing the value of included content.

## Deliverables

- Accurate token counting using a proper tokenizer (not `length / 4`)
- Priority-based truncation that drops lowest-value fragments first
- Per-source budget allocation with configurable ratios
- Hard cap enforcement that guarantees the output fits within the model's limit
- Budget utilization telemetry for optimization feedback

## Dependencies

- E42-S01 (Context Schema & Types) — needs `TokenBudget` and `ContextFragment` types
- E42-S02, S03, S04 — budget enforcer operates on fragments from all sources

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)

## Verification Snapshot (2026-02-19)

- Implemented in: `apps/api/src/services/context-pipeline/token-budget-enforcer.ts`
- Tests: `apps/api/src/__tests__/context-pipeline/token-budget-enforcer.test.ts` — 41 tests passing
- Commit: `24bd2b4` (feat(context-pipeline): add token budget enforcer with priority truncation)
- Acceptance: all criteria verified
