# E28-S02: Flow Engine Completion

## Overview

- Epic: [E28 - Flow Engine & External Integrations](../../README.md)
- Sprint: SPR-15
- Planned window: Week 8 Day 1-3
- Status: In Progress

## Goal

Complete the flow engine by implementing the `ai_step` node, wiring approval gates to the flow_approval table, making cron triggers actually fire flows, and wiring `run_task` to the sandbox dispatch pipeline.

## Deliverables

- `ai_step` node implementation (invokes LLM for decisions/generation)
- Approval gate creates flow_approval record and pauses execution
- Approval resume resumes flow from the paused node
- Cron scheduler actually fires flows
- `run_task` node dispatches to the task queue
- Variable interpolation between flow steps

## Dependencies

- E24 (Thread Intelligence) — task queue and execution pipeline
- E28-S01 — settings for agent config

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
