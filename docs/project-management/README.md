# Fennec v2 -- Project Management

> Complete implementation roadmap for Fennec v2: AI-native development operating system.
> Last updated: 2026-02-19

---

## Project Overview

Fennec v2 collapses the entire software delivery lifecycle -- from conversation to requirements to task execution to deployment -- into a single, continuous flow. Threads are the universal entry point where conversations become structured work executed by autonomous agents in cloud sandboxes.

## Build Status

| Phase | Name                                                                                           | Epics   | Status | Sprint Coverage  |
| ----- | ---------------------------------------------------------------------------------------------- | ------- | ------ | ---------------- |
| 1     | [Core Execution Pipeline](./phase-1-core-execution-pipeline/README.md)                         | E01-E03 | Done   | SPR-01 -- SPR-02 |
| 2     | [Realtime & Streaming](./phase-2-realtime-streaming/README.md)                                 | E04-E05 | Done   | SPR-03           |
| 3     | [GitHub Integration](./phase-3-github-integration/README.md)                                   | E06-E07 | Done   | SPR-03 -- SPR-04 |
| 4     | [Session Continuity & Web Interaction](./phase-4-session-continuity-web-interaction/README.md) | E08-E10 | Done   | SPR-04 -- SPR-05 |
| 5     | [CLI & Local Session Sync](./phase-5-cli-local-session-sync/README.md)                         | E11-E12 | Done   | SPR-05 -- SPR-06 |
| 6     | [Multi-Agent & Environment](./phase-6-multi-agent-environment/README.md)                       | E13-E14 | Done   | SPR-06 -- SPR-07 |
| 7     | [Frontend Completion](./phase-7-frontend-completion/README.md)                                 | E15-E17 | Done   | SPR-07 -- SPR-08 |
| 8     | [Intelligence & Automation](./phase-8-intelligence-automation/README.md)                       | E18-E20 | Done   | SPR-09 -- SPR-10 |
| 9     | [Production Readiness](./phase-9-production-readiness/README.md)                               | E21-E23 | Done   | SPR-10 -- SPR-11 |
| 10    | [Intelligence Layer & Grand Launch](./phase-10-intelligence-layer/README.md)                   | E24-E30 | Done   | SPR-12 -- SPR-16 |
| 11    | [Codebase Hardening & Self-Hosting](./phase-11-codebase-hardening/README.md)                   | E31-E37 | Done   | SPR-17 -- SPR-19 |
| 12    | [Re-Architecture for Production Scale](./phase-12-re-architecture/README.md)                   | E38-E47 | Done   | SPR-20 -- SPR-24 |

## Completed Work (Foundation)

Everything below is built and working. Do not rebuild:

- Monorepo scaffold (pnpm + Turborepo)
- PostgreSQL + Drizzle ORM (26 tables)
- Better Auth (email/password + GitHub OAuth)
- Hono API server (CRUD routes for all domains)
- Next.js frontend (all pages, TanStack Query hooks, mock + real API)
- 51 unit tests + 5 E2E tests

## Dependency Graph

```
Phase 1: Core Execution Pipeline (critical path)
  |
  |---> Phase 2: Realtime (depends on Phase 1)
  |       |
  |       |---> Phase 4: Session Continuity + Web Interaction (depends on 1+2)
  |       |       |
  |       |       |---> Phase 5: CLI Session Sync (depends on 1+4)
  |       |       |
  |       |       \---> Phase 8: Intelligence (depends on 1-4)
  |       |               |
  |       |               \---> Phase 9: Production (depends on all)
  |       |
  |       \---> Phase 7: Frontend Completion (depends on 2+3)
  |
  |---> Phase 3: GitHub Integration (parallel with Phase 2)
  |
  \---> Phase 6: Multi-Agent (depends on Phase 1 only)

Phase 10: Intelligence Layer & Grand Launch (depends on all)
  - Context compiler wiring, CLI harness launcher, skills/knowledge
  - MCP server, flow engine completion, integrations
  - Agent personas, workspace templates, E2E testing

Phase 11: Codebase Hardening (depends on Phase 10)
  - 160+ audit issues resolved, security, correctness, robustness

Phase 12: Re-Architecture for Production Scale (depends on Phase 11)
  - Thread/execution separation, event-driven architecture
  - Daemon as stateless gateway, domain service split
  - Context compilation pipeline, agent-agnostic protocol
  - Unified auth, observability, frontend state simplification
```

## Sprint Calendar

| Sprint | Weeks      | Focus                                        | Epics              |
| ------ | ---------- | -------------------------------------------- | ------------------ |
| SPR-01 | Week 1-2   | Sandbox + Daemon                             | E01, E02           |
| SPR-02 | Week 3-4   | Execution Pipeline + Daemon Completion       | E02, E03           |
| SPR-03 | Week 5-6   | Realtime + GitHub App                        | E04, E05, E06      |
| SPR-04 | Week 7-8   | Git Ops + Session Continuity + Web Chat      | E07, E08, E09      |
| SPR-05 | Week 9-10  | Terminal + CLI Core + Web Chat Completion    | E09, E10, E11      |
| SPR-06 | Week 11-12 | Session Sync + Multi-Agent                   | E12, E13           |
| SPR-07 | Week 13-14 | Environment + Mock Removal                   | E14, E15           |
| SPR-08 | Week 15-16 | Thread View Redesign + Command Bar           | E16, E17           |
| SPR-09 | Week 17-18 | Cost Intelligence + Brain Agent              | E18, E19           |
| SPR-10 | Week 19-20 | Flow Builder + Billing                       | E20, E21           |
| SPR-11 | Week 21-22 | Observability + Documentation                | E22, E23           |
| SPR-12 | Week 23-24 | Intelligence Foundation                      | E24, E25, E28      |
| SPR-13 | Week 25-26 | Execution Loop & CLI                         | E24, E25           |
| SPR-14 | Week 27-28 | Skills & MCP                                 | E26, E27           |
| SPR-15 | Week 29-30 | Knowledge & Integrations                     | E26, E27, E28      |
| SPR-16 | Week 31-32 | Personas, Templates & Launch                 | E28-E30            |
| SPR-17 | Week 33-34 | Critical Path (Pipeline + Security + CLI)    | E31, E32, E33      |
| SPR-18 | Week 35-36 | Correctness (API + Web)                      | E34, E35           |
| SPR-19 | Week 37-38 | Robustness (Schema + Types + Cleanup)        | E36, E37           |
| SPR-20 | Week 39-40 | Foundation (Thread Separation + Event Bus)   | E38, E39           |
| SPR-21 | Week 41-42 | Core Services (Daemon + Service Split)       | E39, E40, E41      |
| SPR-22 | Week 43-44 | Pipeline & Protocol                          | E41, E42, E47      |
| SPR-23 | Week 45-46 | Platform Capabilities (Auth + Observability) | E44, E45, E46, E47 |
| SPR-24 | Week 47-48 | Stabilization (Frontend + Flow Deferral)     | E43, E46           |

Total: 24 sprints, 48 weeks (~12 months)

## Parallel Tracks

- **Track A (Critical Path):** Phase 1 -> Phase 2 -> Phase 4 -> Phase 5
- **Track B (GitHub):** Phase 3 (can run parallel with Phase 2)
- **Track C (Agent Diversity):** Phase 6 (can start after Phase 1)
- **Track D (Frontend):** Phase 7 (can start after Phase 3)
- **Track E (Intelligence):** Phase 8 (needs Phase 1-4 stable)
- **Track F (Launch):** Phase 9 (last)

## Epic Index

| ID  | Epic                                  | Phase | Priority | Sprint                 |
| --- | ------------------------------------- | ----- | -------- | ---------------------- |
| E01 | Sandbox Package                       | 1     | HIGH     | SPR-01                 |
| E02 | Daemon Package                        | 1     | HIGH     | SPR-01, SPR-02         |
| E03 | Execution Services                    | 1     | HIGH     | SPR-02                 |
| E04 | Realtime Package                      | 2     | HIGH     | SPR-03                 |
| E05 | Frontend WebSocket                    | 2     | HIGH     | SPR-03                 |
| E06 | GitHub App & Auth                     | 3     | HIGH     | SPR-03                 |
| E07 | Git Ops & PR Automation               | 3     | MEDIUM   | SPR-04                 |
| E08 | Session Continuity                    | 4     | HIGH     | SPR-04                 |
| E09 | Web Agent Chat                        | 4     | HIGH     | SPR-04, SPR-05         |
| E10 | Sandbox Terminal                      | 4     | MEDIUM   | SPR-05                 |
| E11 | CLI Core                              | 5     | MEDIUM   | SPR-05                 |
| E12 | Session Sync                          | 5     | HIGH     | SPR-06                 |
| E13 | Multi-Agent Support                   | 6     | MEDIUM   | SPR-06                 |
| E14 | Environment Management                | 6     | MEDIUM   | SPR-07                 |
| E15 | Mock-to-Real Migration                | 7     | MEDIUM   | SPR-07                 |
| E16 | Thread View Redesign                  | 7     | HIGH     | SPR-08                 |
| E17 | Command Bar                           | 7     | MEDIUM   | SPR-08                 |
| E18 | Cost Intelligence                     | 8     | MEDIUM   | SPR-09                 |
| E19 | Brain Agent                           | 8     | MEDIUM   | SPR-09                 |
| E20 | Flow Builder                          | 8     | LOW      | SPR-10                 |
| E21 | Billing                               | 9     | LOW      | SPR-10                 |
| E22 | Observability                         | 9     | LOW      | SPR-11                 |
| E23 | Documentation                         | 9     | LOW      | SPR-11                 |
| E24 | Thread Intelligence                   | 10    | HIGH     | SPR-12, SPR-13         |
| E25 | CLI Harness Launcher                  | 10    | HIGH     | SPR-12, SPR-13         |
| E26 | Skills & Knowledge                    | 10    | HIGH     | SPR-14, SPR-15         |
| E27 | Fennec MCP Server                     | 10    | HIGH     | SPR-14, SPR-15         |
| E28 | Flow Engine & Integrations            | 10    | MEDIUM   | SPR-12, SPR-15, SPR-16 |
| E29 | Personas & Templates                  | 10    | MEDIUM   | SPR-16                 |
| E30 | Launch Readiness                      | 10    | HIGH     | SPR-16                 |
| E31 | Execution Pipeline Fixes              | 11    | HIGH     | SPR-17                 |
| E32 | Security & Authorization              | 11    | HIGH     | SPR-17                 |
| E33 | CLI Auth & MCP Fixes                  | 11    | HIGH     | SPR-17                 |
| E34 | API Server Correctness                | 11    | MEDIUM   | SPR-18                 |
| E35 | Web Frontend UX Fixes                 | 11    | MEDIUM   | SPR-18                 |
| E36 | DB Schema & Package Infra             | 11    | MEDIUM   | SPR-19                 |
| E37 | Types & Dead Code Cleanup             | 11    | LOW      | SPR-19                 |
| E38 | Thread & Execution Context Separation | 12    | HIGH     | SPR-20                 |
| E39 | Event-Driven Architecture             | 12    | HIGH     | SPR-20, SPR-21         |
| E40 | Daemon as Stateless Gateway           | 12    | HIGH     | SPR-21                 |
| E41 | Domain Service Split                  | 12    | HIGH     | SPR-21, SPR-22         |
| E42 | Context Compilation Pipeline          | 12    | HIGH     | SPR-22                 |
| E43 | Flow Editor Strategic Deferral        | 12    | LOW      | SPR-24                 |
| E44 | Unified Token-Based Auth              | 12    | MEDIUM   | SPR-23                 |
| E45 | First-Class Observability             | 12    | MEDIUM   | SPR-23                 |
| E46 | Frontend State Simplification         | 12    | MEDIUM   | SPR-23, SPR-24         |
| E47 | Agent-Agnostic Protocol               | 12    | HIGH     | SPR-22, SPR-23         |

## Parallel Tracks (Phase 12)

- **Track A (Data Model):** E38 Thread/Execution Separation (SPR-20)
- **Track B (Infrastructure):** E39 Event Bus → E40 Daemon Gateway → E41 Service Split (SPR-20-22)
- **Track C (Intelligence):** E42 Context Pipeline + E47 Agent Protocol (SPR-22-23)
- **Track D (Platform):** E44 Auth + E45 Observability (SPR-23)
- **Track E (Frontend):** E46 State Simplification + E43 Flow Deferral (SPR-23-24)

## Key Reference Documents

- [Architecture Overview](../system-design/01-architecture-overview.md)
- [Data Model](../system-design/02-data-model.md)
- [Execution Pipeline](../system-design/03-execution-pipeline.md)
- [Agent System](../system-design/04-agent-system.md)
- [Sandbox Environment](../system-design/05-sandbox-environment.md)
- [Realtime & Events](../system-design/06-realtime-and-events.md)
- [Authentication](../system-design/07-authentication.md)
- [Context Compilation](../system-design/08-context-compilation.md)
- [API Reference](../system-design/09-api-reference.md)
- [Observability](../system-design/10-observability.md)
- [Operational](../system-design/11-operational.md)
- [Session Sync & Web Agent Interaction Design](./2026-02-14-session-sync-and-web-agent-interaction-design.md)
- [PRD Analysis](./PRD_ANALYSIS.md)
- [Audit Report](./AUDIT-REPORT.md)
- [Detailed Audit (2026-02-17)](./audit-2026-02-17.md)
