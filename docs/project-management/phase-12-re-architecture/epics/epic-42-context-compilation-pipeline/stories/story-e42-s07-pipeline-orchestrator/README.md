# E42-S07 - Pipeline Orchestrator

## Overview

- Epic: [E42 - Context Compilation Pipeline](../../README.md)
- Sprint: SPR-22
- Status: Planned

## Goal

Build the pipeline orchestrator that composes all context sources (thread history, codebase snippets, workspace settings) into a final `ContextPacket` with full telemetry. This is the top-level entry point that coordinates source compilation, budget enforcement, caching, and metrics collection.

## Deliverables

- Orchestrator that invokes all source compilers in parallel
- Cache check before compilation, cache store after
- Budget enforcement across all assembled fragments
- Full telemetry output: timing per stage, token breakdown, cache status
- Integration with existing `compileContext` call sites for backward compatibility

## Dependencies

- E42-S01 through E42-S06 — all source compilers, budget enforcer, and cache layer

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
