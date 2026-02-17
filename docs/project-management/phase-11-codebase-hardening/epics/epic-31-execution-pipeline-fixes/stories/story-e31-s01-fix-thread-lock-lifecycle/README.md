# E31-S01 - Fix Thread Lock Lifecycle

## Overview

- Epic: [E31 - Execution Pipeline Fixes](../../README.md)
- Sprint: Sprint 17
- Planned window: Week 33 Day 1-2
- Status: Not Started

## Goal

Ensure thread locks are properly acquired and released during task execution, preventing 24-hour thread blocking.

## Deliverables

- Thread lock released in finally block after task execution
- Sandbox cleanup moved outside DB transaction to prevent connection pool exhaustion
- Rate limiter token bucket has eviction policy

## Dependencies

- None

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
