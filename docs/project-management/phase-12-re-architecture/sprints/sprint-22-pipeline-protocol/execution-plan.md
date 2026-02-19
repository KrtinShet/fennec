# SPR-22 Execution Plan

## Parallel Tracks

**Track E (E41 completion):** Worker extraction + IPC + health checks
**Track F (E42):** Context compilation pipeline (all 7 stages)
**Track G (E47 start):** Agent protocol types + Claude adapter

Track F and G run in parallel. Track E wraps up domain service split from SPR-21.

---

## Week 43 Day 1-2

### Track E

- [x] [E41-S03 - Extract Worker Process](../../epics/epic-41-domain-service-split/stories/story-e41-s03-extract-worker-process/tasks.md) (start)
  - Scaffold apps/worker, migrate context-compiler.ts
  - Job queue pattern with pg NOTIFY triggers

### Track F

- [x] [E42-S01 - Context Schema & Types](../../epics/epic-42-context-compilation-pipeline/stories/story-e42-s01-context-schema-types/tasks.md)
  - Pipeline stage interface, composition engine, config schema

### Track G

- [x] [E47-S01 - Agent Protocol Types](../../epics/epic-47-agent-agnostic-protocol/stories/story-e47-s01-agent-protocol-types/tasks.md)
  - ExecutionRequest, ExecutionEvent types, Zod schemas

## Week 43 Day 2-3

### Track F

- [x] [E42-S02 - Thread History Compiler](../../epics/epic-42-context-compilation-pipeline/stories/story-e42-s02-thread-history-compiler/tasks.md)
  - Message, task, codebase, knowledge, git history gatherers

## Week 43 Day 3-5

### Track E

- [x] E41-S03 (complete) — Cost calculation, webhook delivery migrated
- [x] [E41-S04 - Inter-Service Communication](../../epics/epic-41-domain-service-split/stories/story-e41-s04-inter-service-communication/tasks.md)
  - pg NOTIFY client, trace ID propagation, service discovery

### Track F

- [x] [E42-S03 - Codebase Snippet Injector](../../epics/epic-42-context-compilation-pipeline/stories/story-e42-s03-codebase-snippet-injector/tasks.md)
  - Relevance scoring, recency decay, priority signals

### Track G

- [x] [E47-S02 - Claude CLI Adapter](../../epics/epic-47-agent-agnostic-protocol/stories/story-e47-s02-claude-cli-adapter/tasks.md)
  - Wrap Claude stream-json → protocol events, tool call translation

## Week 44 Day 1-2

### Track E

- [x] [E41-S05 - Service Health & Scaling](../../epics/epic-41-domain-service-split/stories/story-e41-s05-service-health-scaling/tasks.md)
  - /health + /ready on all processes, graceful shutdown, Docker Compose update

### Track F

- [x] [E42-S04 - Workspace Settings Injector](../../epics/epic-42-context-compilation-pipeline/stories/story-e42-s04-workspace-settings-injector/tasks.md)
  - Workspace config resolver, agent instructions, tool allowlists, project overrides

## Week 44 Day 2-4

### Track F

- [x] [E42-S05 - Token Budget Enforcer](../../epics/epic-42-context-compilation-pipeline/stories/story-e42-s05-token-budget-enforcer/tasks.md)
  - Calibrated token counting, elastic per-source allocation, priority truncation, hard cap guarantee

- [x] [E42-S06 - Context Cache Layer](../../epics/epic-42-context-compilation-pipeline/stories/story-e42-s06-context-cache-layer/tasks.md)
  - Redis-backed cache, deterministic key generation, TTL, graceful degradation

## Week 44 Day 4-5

### Track F

- [x] [E42-S07 - Pipeline Orchestrator](../../epics/epic-42-context-compilation-pipeline/stories/story-e42-s07-pipeline-orchestrator/tasks.md)
  - Top-level orchestrator: parallel source compilation, cache, budget enforcement, telemetry, feature flag

## Sprint Cadence

- Daily standup: coordinate pipeline stages (Track F) with worker extraction (Track E).
- Mid-sprint review (Week 43 Day 5): verify pipeline architecture works with extracted worker process.
- Sprint demo: run full context compilation pipeline end-to-end, show Claude adapter producing protocol events.
