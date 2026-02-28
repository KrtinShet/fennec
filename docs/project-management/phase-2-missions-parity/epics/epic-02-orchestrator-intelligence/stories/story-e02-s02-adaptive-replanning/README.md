# E02-S02 — Adaptive Replanning

## Overview

- Epic: [E02 — Orchestrator Intelligence](../../README.md)
- Sprint: SPR-02
- Status: Planned

## Goal

When tasks fail, milestones don't validate, or the user requests direction changes, the orchestrator uses an LLM to reason about what to do next — reorder tasks, modify scope, create recovery plans.

## Deliverables

- LLM-driven decision making for failure recovery
- Replan capability (modify remaining tasks mid-mission)
- User intervention handling (scope changes, reprioritization)
- Decision logging for all orchestrator choices

## Dependencies

- [E02-S01](../story-e02-s01-mission-engine/README.md) — Mission engine must exist
- [E05-S01](../../epic-05-multi-model-routing/stories/story-e05-s01-role-definitions/README.md) — Need orchestrator role config

## Detail Files

- [Task Breakdown](./tasks.md)
- [Acceptance Criteria](./acceptance.md)
