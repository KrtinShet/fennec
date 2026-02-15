# Phase 8: Intelligence & Automation

## Overview

Phase 8 adds intelligence and automation capabilities to Fennec. This includes cost tracking and budget controls, the brain agent for mission decomposition into parallelizable tasks, and the flow builder for visual automation pipelines with triggers, conditions, and approval gates.

This phase depends on Phases 1-4 being stable (execution pipeline, realtime streaming, GitHub integration, session continuity).

## Goals

- Track agent execution costs with per-thread, per-task, and per-workspace granularity
- Implement budget controls with warnings, hard stops, and model auto-downgrade
- Build a brain agent that decomposes high-level missions into structured task proposals
- Support parallel worker execution for independent tasks
- Create a visual flow builder for multi-step automation pipelines

## Epics

| ID  | Epic                                                                         | Priority | Dependencies                              | Sprint |
| --- | ---------------------------------------------------------------------------- | -------- | ----------------------------------------- | ------ |
| E18 | [Cost Intelligence](./epics/epic-18-cost-intelligence/README.md)             | MEDIUM   | E03 (execution services)                  | SPR-09 |
| E19 | [Brain Agent (Mission Decomposition)](./epics/epic-19-brain-agent/README.md) | MEDIUM   | E03 (execution), E08 (session continuity) | SPR-09 |
| E20 | [Flow Builder & Automations](./epics/epic-20-flow-builder/README.md)         | LOW      | E03 (execution), E07 (GitHub webhooks)    | SPR-10 |

## Timeline

- **SPR-09** (Week 17-18): Cost intelligence + Brain agent
- **SPR-10** (Week 19-20): Flow builder & automations

## Success Criteria

- [x] Every agent execution records accurate cost data (model, tokens, USD)
- [x] Cost dashboard shows spend breakdowns by project, model, thread, and time period
- [x] Budget limits enforce warnings at 80% and hard stops at 100%
- [x] Brain agent decomposes missions into structured task proposals with dependencies
- [x] Task proposals can be approved, edited, or dismissed from the thread view
- [x] Independent tasks execute in parallel sandboxes
- [x] Flow builder allows visual creation of multi-step automation pipelines
- [x] Flow execution engine supports triggers, conditions, and approval gates
