# Phase 12 - Re-Architecture for Production Scale

> Restructure Fennec v2's architecture from a working monolith into a production-grade, multi-tenant platform with clean separation of concerns, event-driven processing, and independently scalable services.

## Status: Planned

## Goal

Transform the functional but monolithic Fennec v2 codebase into a production-grade platform that supports multi-tenant workspaces at scale. This phase focuses on structural correctness: separating execution concerns, decoupling services through events, simplifying the daemon to a stateless gateway, and establishing first-class observability. The output is a system that can be operated, scaled, and extended by teams — not just the original author.

## Success Criteria

- [ ] Thread and execution contexts are cleanly separated (no leakage between conversation and task execution state)
- [ ] All inter-service communication flows through a durable event bus (no direct cross-service calls)
- [ ] Daemon is stateless: no in-memory session state, all persistence in the event store
- [ ] Domain services (billing, notifications, projects, sprints) are independently deployable modules
- [ ] Context compilation is a standalone pipeline stage with deterministic token budgeting
- [ ] Flow Editor is formally deferred with documented rationale and future spec
- [ ] All API routes use unified token-based auth with workspace-scoped permissions
- [ ] Every execution produces structured traces, spans, and cost attribution
- [ ] Frontend state sources from a single normalized cache with no duplicated server state
- [ ] Agent protocol is abstracted: Claude CLI, OpenAI Agents, and custom runners share one interface

## Epics

| ID  | Epic                                                                                           | Priority | Sprint     | Status  |
| --- | ---------------------------------------------------------------------------------------------- | -------- | ---------- | ------- |
| E38 | [Thread & Execution Context Separation](./epics/epic-38-thread-execution-separation/README.md) | HIGH     | SPR-20     | Planned |
| E39 | [Event-Driven Architecture](./epics/epic-39-event-driven-architecture/README.md)               | HIGH     | SPR-20, 21 | Planned |
| E40 | [Daemon as Stateless Gateway](./epics/epic-40-daemon-stateless-gateway/README.md)              | HIGH     | SPR-21     | Planned |
| E41 | [Domain Service Split](./epics/epic-41-domain-service-split/README.md)                         | HIGH     | SPR-21, 22 | Planned |
| E42 | [Context Compilation Pipeline](./epics/epic-42-context-compilation-pipeline/README.md)         | HIGH     | SPR-22     | Planned |
| E43 | [Flow Editor Strategic Deferral](./epics/epic-43-flow-editor-deferral/README.md)               | LOW      | SPR-24     | Planned |
| E44 | [Unified Token-Based Auth](./epics/epic-44-unified-auth/README.md)                             | MEDIUM   | SPR-23     | Planned |
| E45 | [First-Class Observability](./epics/epic-45-observability/README.md)                           | MEDIUM   | SPR-23     | Planned |
| E46 | [Frontend State Simplification](./epics/epic-46-frontend-state-simplification/README.md)       | MEDIUM   | SPR-23, 24 | Planned |
| E47 | [Agent-Agnostic Protocol](./epics/epic-47-agent-agnostic-protocol/README.md)                   | HIGH     | SPR-22, 23 | Planned |

## Sprint Coverage

| Sprint | Name                  | Focus                                          | Epics              |
| ------ | --------------------- | ---------------------------------------------- | ------------------ |
| SPR-20 | Foundation            | Context separation + event bus foundations     | E38, E39           |
| SPR-21 | Core Services         | Stateless daemon + domain service split begins | E39, E40, E41      |
| SPR-22 | Pipeline & Protocol   | Context compilation + agent abstraction begins | E41, E42, E47      |
| SPR-23 | Platform Capabilities | Auth, observability, agent protocol completion | E44, E45, E46, E47 |
| SPR-24 | Stabilization         | Frontend state + flow editor deferral          | E43, E46           |

## Dependency Graph

```
E38 (Thread/Exec Separation) ──────────────────────────┐
                                                        ▼
E39 (Event-Driven Arch) ─────────────────────> E40 (Stateless Daemon)
        │                                               │
        ▼                                               ▼
E41 (Domain Service Split) ──────────────────> E42 (Context Pipeline)
        │                                               │
        └───────────────────────────────────────> E47 (Agent Protocol)
                                                        │
                                          ┌─────────────┼─────────────┐
                                          ▼             ▼             ▼
                                    E44 (Auth)   E45 (Observ.)  E46 (Frontend)
                                                                       │
                                                               E43 (Flow Deferral)
```

**Key dependencies:**

- E38 must complete before E39 (execution context model informs event schema)
- E39 must complete before E40 (event bus required for stateless daemon)
- E40 + E41 must complete before E42 (domain split defines context sources)
- E42 + E41 must complete before E47 (agent protocol wraps domain services + context)
- E47 must complete before E44, E45 (auth/observability hooks into agent protocol)
- E46 and E43 can run late in SPR-23/24 independently

## Parallel Execution Strategy

**SPR-20 (2 parallel tracks):**

- Track A: E38 — Thread & execution context model redesign (packages/types, packages/db)
- Track B: E39 — Event bus foundations (packages/events, infra/redis-streams)

**SPR-21 (3 parallel tracks):**

- Track C: E39 cont. — Event bus wiring across services
- Track D: E40 — Daemon stateless refactor (packages/daemon)
- Track E: E41 — Domain service module extraction (apps/api/src/services/\*)

**SPR-22 (2 parallel tracks):**

- Track F: E42 — Context compilation pipeline (new package: packages/context)
- Track G: E41 cont. + E47 — Agent protocol abstraction (packages/agent-runtime)

**SPR-23 (3 parallel tracks):**

- Track H: E44 — Unified auth tokens (packages/auth, apps/api)
- Track I: E45 — Observability (packages/telemetry, OpenTelemetry)
- Track J: E46 + E47 cont. — Frontend state + agent protocol finalization

**SPR-24 (2 parallel tracks):**

- Track K: E46 cont. — Frontend state normalization (apps/web)
- Track L: E43 — Flow editor deferral + spec documentation
