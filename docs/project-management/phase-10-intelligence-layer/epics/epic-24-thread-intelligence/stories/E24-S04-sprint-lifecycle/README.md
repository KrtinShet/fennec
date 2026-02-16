# E24-S04: Sprint Lifecycle Automation

## Overview

- Epic: [E24 - Context Compiler & Intelligence Loop](../../README.md)
- Sprint: SPR-13
- Planned window: Week 3 Day 3-5
- Status: Not Started

## Goal

Automate sprint execution: starting a sprint queues all dependency-free tasks, the sprint auto-completes when all tasks finish, and a progress API lets the frontend show real-time sprint status.

## Deliverables

- `apps/api/src/services/sprint-executor.ts` — sprint start execution, auto-completion detection
- Sprint start route wired to executor
- `GET /api/sprints/:id/progress` endpoint returning task counts by status
- WebSocket broadcast on sprint progress changes

## Dependencies

- E24-S03 (Task Dependency Cascade) — dependency-aware queue claiming must work before sprint execution makes sense

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
