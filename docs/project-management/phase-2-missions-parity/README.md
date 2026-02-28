# Phase 2 — Missions Parity

Close the 5 critical gaps between Fennec v3 and Factory.ai's Droid Missions architecture, taking Fennec from ~55% to ~90% parity with the industry leader.

## Context

After thorough research of Factory.ai's Droid architecture, we identified that Fennec already excels at worker isolation (95%), self-healing (95%), execution pipeline (90%), and task decomposition (80%). The gaps are in higher-level orchestration, validation, and developer experience.

## Epics

| Epic | Name | Stories | Sprint Coverage | Status |
|------|------|---------|-----------------|--------|
| E01 | [Skill System](./epics/epic-01-skill-system/README.md) | 4 | SPR-01 | Planned |
| E02 | [Orchestrator Intelligence](./epics/epic-02-orchestrator-intelligence/README.md) | 3 | SPR-01, SPR-02 | Planned |
| E03 | [Milestone Validation](./epics/epic-03-milestone-validation/README.md) | 3 | SPR-02, SPR-03 | Planned |
| E04 | [Mission Control UI](./epics/epic-04-mission-control-ui/README.md) | 3 | SPR-03 | Planned |
| E05 | [Multi-Model Role Routing](./epics/epic-05-multi-model-routing/README.md) | 3 | SPR-01, SPR-02 | Planned |

## Dependency Graph

```
E01 (Skill System) ──────────────────────┐
E05 (Multi-Model Routing) ──┐            │
                             ├─► E02 (Orchestrator Intelligence)
E03 (Milestone Validation) ──┘            │
                                          ├─► E04 (Mission Control UI)
E02 (Orchestrator Intelligence) ──────────┘
```

E01 and E05 can start in parallel. E02 depends on E01-S01 (skill schema) and E05-S01 (role definitions). E03 can start in parallel with E01/E05. E04 depends on E02 and E03 being substantially complete.

## Sprint Plan

| Sprint | Duration | Focus | Stories |
|--------|----------|-------|---------|
| SPR-01 | Week 1-2 | Foundations: skill schema, discovery, role definitions, model router, mission engine | E01-S01, E01-S02, E05-S01, E05-S02, E02-S01 |
| SPR-02 | Week 3-4 | Intelligence: skill injection, adaptive replanning, follow-up tasks, milestone schema, validation runner | E01-S03, E02-S02, E02-S03, E03-S01, E03-S02 |
| SPR-03 | Week 5-6 | UI + Polish: skill learning, regression detection, mission dashboard, live agent view, intervention controls, cost optimization | E01-S04, E03-S03, E04-S01, E04-S02, E04-S03, E05-S03 |

## Key Decisions

- Skills are markdown files with YAML frontmatter (Factory.ai pattern) — stored in project repos + ~/.fennec/skills/
- Orchestrator is LLM-driven (spawns as agent) but constrained by structured output schema
- Milestones are task group checkpoints with mandatory validation phases
- Mission Control UI is a new page at /projects/[id]/missions
- Multi-model routing is per-role config, not per-task (orchestrator, worker, validator, researcher)
