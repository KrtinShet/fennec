# E24-S01: Context Compiler Service

## Overview

- Epic: [E24 - Context Compiler & Intelligence Loop](../../README.md)
- Sprint: SPR-12
- Planned window: Week 1 Day 1-3
- Status: Not Started

## Goal

Build the `compileContext()` service that assembles a rich, token-budgeted system prompt from workspace skills, project context, thread state, and knowledge docs before every agent invocation.

## Deliverables

- `apps/api/src/services/context-compiler.ts` — core `compileContext()` function
- `apps/api/src/services/skills-resolver.ts` — resolve effective skills for a workspace+project pair
- Integration into `TurnProcessor` (thread chat dispatch) and `QueueProcessor` (task queue dispatch)
- Token budget management with configurable limits per model

## Dependencies

- None (builds on existing services; skills schema can be bootstrapped with a minimal table if E26 is not yet started)

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
