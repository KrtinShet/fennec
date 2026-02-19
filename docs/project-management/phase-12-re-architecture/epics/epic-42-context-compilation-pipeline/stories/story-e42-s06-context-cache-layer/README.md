# E42-S06 - Context Cache Layer

## Overview

- Epic: [E42 - Context Compilation Pipeline](../../README.md)
- Sprint: SPR-22
- Status: Planned

## Goal

Build a Redis-backed cache layer for compiled context packets, keyed on a deterministic hash of thread state, task details, and codebase version. Avoids recompiling identical context across consecutive agent turns.

## Deliverables

- Deterministic cache key generation from thread + task + codebase state
- Redis-backed cache store with configurable TTL
- Cache hit/miss telemetry for optimization
- Cache invalidation on thread message changes, task updates, or codebase changes
- Graceful degradation when Redis is unavailable (skip cache, compile fresh)

## Dependencies

- E42-S01 (Context Schema & Types) — needs `ContextPacket` type for serialization
- E42-S05 (Token Budget Enforcer) — cache stores post-budgeting output

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
