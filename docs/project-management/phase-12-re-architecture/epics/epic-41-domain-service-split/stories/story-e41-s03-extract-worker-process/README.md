# E41-S03 - Extract Worker Process

## Overview

- Epic: [E41 - Domain Service Split](../../README.md)
- Sprint: Sprint 22
- Planned window: Week 43 Day 1-3
- Status: Not Started

## Goal

Move CPU-intensive and long-running background work out of the API and execution engine into a dedicated `apps/worker/` process. The worker handles context compilation, cost calculation, and future webhook delivery. It receives work via pg NOTIFY and reports results back via DB updates.

## Deliverables

- New `apps/worker/` package with entry point and job runner
- `context-compiler.ts` moved to worker with job queue pattern
- Cost calculation logic extracted from `billing.ts` and run in worker
- Worker reports job results via DB update + pg NOTIFY to requesting process
- Execution engine no longer blocks on context compilation before dispatching to gateway

## Dependencies

- E41-S01 — service boundary map
- E39 — pg LISTEN/NOTIFY infrastructure
- E41-S02 — execution engine must be extracted first (context compilation is called from turn-processor and queue)

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
