# E04-S01 — Mission Dashboard

## Overview

- Epic: [E04 — Mission Control UI](../../README.md)
- Sprint: SPR-03
- Status: Planned

## Goal

Main mission control page showing all missions for a project, their status, progress, and milestone breakdown. The "project manager" view.

## Deliverables

- `/projects/[id]/missions` page
- Mission list with status badges and progress bars
- Individual mission detail view with milestone timeline
- Real-time updates via WebSocket/SSE
- React Query hooks for mission data

## Dependencies

- [E02-S01](../../epic-02-orchestrator-intelligence/stories/story-e02-s01-mission-engine/README.md) — Mission API exists
- [E03-S01](../../epic-03-milestone-validation/stories/story-e03-s01-milestone-schema/README.md) — Milestone data

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
