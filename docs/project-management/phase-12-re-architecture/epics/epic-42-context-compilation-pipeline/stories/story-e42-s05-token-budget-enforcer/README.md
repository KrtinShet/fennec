# E42-S05 - Token Budget Enforcer

## Overview

- Epic: [E42 - Context Compilation Pipeline](../../README.md)
- Sprint: SPR-22
- Status: Planned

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
