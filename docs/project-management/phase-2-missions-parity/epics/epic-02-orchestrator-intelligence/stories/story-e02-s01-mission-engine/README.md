# E02-S01 — Mission Engine

## Overview

- Epic: [E02 — Orchestrator Intelligence](../../README.md)
- Sprint: SPR-01
- Status: Planned

## Goal

Create a `MissionEngine` service that manages the lifecycle of a multi-task "mission" — from approved decomposition plan through execution of all tasks to completion. The engine is LLM-augmented: it uses an agent to make orchestration decisions (what to execute next, when to pause, how to handle failures) while the actual execution remains code-driven.

## Deliverables

- `missions` DB table and store
- `MissionEngine` service with lifecycle management
- Mission states: planning → approved → executing → validating → completed | failed
- API routes for mission CRUD and control
- EventBus integration for mission lifecycle events

## Dependencies

- None (builds on existing TaskExecutor, Scheduler, TaskDecomposer)

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
