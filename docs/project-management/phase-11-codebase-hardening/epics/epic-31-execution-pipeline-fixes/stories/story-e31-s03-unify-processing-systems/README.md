# E31-S03 - Unify Processing Systems

## Overview

- Epic: [E31 - Execution Pipeline Fixes](../../README.md)
- Sprint: Sprint 17
- Planned window: Week 33 Day 3-5
- Status: Not Started

## Goal

Coordinate the dual processing systems (ThreadQueueProcessor + TurnProcessor) to prevent race conditions and ensure correct turn/task dispatch.

## Deliverables

- Cross-processor awareness via shared thread lock
- Turn creation with explicit status and inherited agent settings
- Immediate turn dispatch instead of polling delay
- Correct cascade logic for turn-based vs task-based execution

## Dependencies

- [E31-S01](../story-e31-s01-fix-thread-lock-lifecycle/README.md) (thread lock must work correctly first)

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
