# Phase 1: Core Execution Pipeline

## Overview

Phase 1 builds the foundational execution pipeline that powers Fennec's autonomous agent system. This phase delivers the sandbox infrastructure (where agents run), the daemon (which manages agent processes and streams output), and the API services that wire everything together.

This is the **critical path** -- all subsequent phases depend on these components being operational.

## Goals

- Provision sandboxed environments (Docker locally, E2B in production) for agent execution
- Build a daemon process that spawns Claude Code agents, captures streaming output, and delivers messages to the API
- Create API services for daemon event ingestion, sandbox lifecycle management, and thread queue processing
- Deliver an end-to-end execution flow: user sends message -> thread queues -> sandbox boots -> agent executes -> results stream back

## Epics

| ID  | Epic                                                                        | Priority | Dependencies  | Sprint         |
| --- | --------------------------------------------------------------------------- | -------- | ------------- | -------------- |
| E01 | [Sandbox Package Implementation](./epics/epic-01-sandbox-package/README.md) | HIGH     | None          | SPR-01         |
| E02 | [Daemon Package Implementation](./epics/epic-02-daemon-package/README.md)   | HIGH     | E01           | SPR-01, SPR-02 |
| E03 | [API Execution Services](./epics/epic-03-api-execution-services/README.md)  | HIGH     | E01, E02      | SPR-02         |
| E04 | [Thread Turn Chat Architecture](./epics/epic-04-thread-turn-chat/README.md) | HIGH     | E01, E02, E03 | SPR-03         |

## Timeline

- **SPR-01** (Week 1-2): Sandbox package + Daemon core
- **SPR-02** (Week 3): API execution services + Integration testing
- **SPR-03** (Week 4): Thread turn chat architecture — wiring chat into the execution pipeline

## Success Criteria

- [x] Docker sandbox boots locally, clones a repo, executes commands
- [x] E2B sandbox provisions in production, supports hibernate/resume
- [x] Daemon spawns Claude Code, streams output as structured messages
- [x] API ingests daemon events, stores messages, updates thread status
- [x] Thread queue processor respects concurrency limits and handles failures
- [x] End-to-end test passes: message -> queue -> sandbox -> agent -> results
