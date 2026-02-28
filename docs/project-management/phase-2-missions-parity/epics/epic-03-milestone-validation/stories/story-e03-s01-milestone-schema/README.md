# E03-S01 — Milestone Schema & Lifecycle

## Overview

- Epic: [E03 — Milestone Validation](../../README.md)
- Sprint: SPR-02
- Status: Planned

## Goal

Define milestone data model and lifecycle within missions. Milestones group tasks into validation checkpoints — all tasks in a milestone must complete before the next begins.

## Deliverables

- Milestone table already defined in E02-S01 (mission_milestones)
- Milestone lifecycle state machine (pending → executing → validating → passed | failed)
- Milestone boundary detection in MissionEngine tick loop
- API endpoints for milestone status

## Dependencies

- [E02-S01](../../epic-02-orchestrator-intelligence/stories/story-e02-s01-mission-engine/README.md) — Mission engine with milestone tables

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
