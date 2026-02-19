# System Design Documentation

> Fennec v2 — AI-native development operating system.

---

## Document Index

| #   | Document                                                          | Description                                                                              |
| --- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 01  | [Architecture Overview](./01-architecture-overview.md)            | High-level system topology, apps, packages, deployment modes, key design decisions       |
| 02  | [Data Model](./02-data-model.md)                                  | Full database schema, ER diagrams, enums, Drizzle ORM patterns                           |
| 03  | [Execution Pipeline](./03-execution-pipeline.md)                  | End-to-end turn-based and task-based execution flows, daemon protocol, real-time updates |
| 04  | [Sandbox Lifecycle](./sandbox-lifecycle.md)                       | Sandbox provisioning, setup, hibernation, and cleanup across providers                   |
| 05  | [Sandbox Terminal](./sandbox-terminal.md)                         | Browser-based PTY terminal proxied through WebSocket to sandbox                          |
| 06  | [Sandbox Contract](./sandbox-contract.md)                         | Provider abstraction interface and sandbox setup contracts                               |
| 07  | [Auth Flow](./auth-flow.md)                                       | Better Auth setup, session management, GitHub OAuth, daemon token auth                   |
| 08  | [API Contracts](./api-contracts.md)                               | REST endpoint catalog, request/response schemas, route mounting                          |
| 09  | [Realtime Communication](./realtime-communication.md)             | WebSocket channels, broadcast functions, client reconnection                             |
| 10  | [Event Bus Architecture](./event-bus-architecture.md)             | PostgreSQL LISTEN/NOTIFY event bus, channel catalog, CompositeEventBus                   |
| 11  | [Daemon Gateway Architecture](./daemon-gateway-architecture.md)   | Agent process manager, CLI adapters, message delivery protocol                           |
| 12  | [Context Compilation Pipeline](./context-compilation-pipeline.md) | System prompt assembly, token budgeting, priority-ordered sections                       |
| 13  | [Agent Pipeline](./agent-pipeline.md)                             | Multi-agent support, agent registry, CLI adapters for Claude/Gemini/Codex                |
| 14  | [Service Boundary Map](./service-boundary-map.md)                 | Service ownership boundaries and inter-service communication                             |
| 15  | [Domain Service Split ADR](./domain-service-split-adr.md)         | Architecture decision record for the 3-process split                                     |
| 16  | [Cross-Service Error Handling](./cross-service-error-handling.md) | Error propagation, retry strategies, dead letter handling                                |
| 17  | [Service Performance Baseline](./service-performance-baseline.md) | Latency targets, throughput benchmarks, resource limits                                  |
| 18  | [Observability](./observability.md)                               | Logging, metrics, tracing, health checks                                                 |
| 19  | [Flow Editor Future Spec](./flow-editor-future-spec.md)           | Planned visual automation flow editor                                                    |

### Legacy Files (replaced by numbered docs)

The following files are superseded by numbered documents but kept for reference:

- `architecture-overview.md` --> replaced by `01-architecture-overview.md`
- `database-schema.md` --> replaced by `02-data-model.md`
- `data-flow.md` --> replaced by `03-execution-pipeline.md`

---

## Reading Guide

**New to the project?**
Start with [01 Architecture Overview](./01-architecture-overview.md) for the full system topology, then read [02 Data Model](./02-data-model.md) to understand the domain, then [03 Execution Pipeline](./03-execution-pipeline.md) for the core flow.

**Working on auth?**
Read [07 Auth Flow](./auth-flow.md) and the auth sections in [08 API Contracts](./api-contracts.md).

**Working on the frontend / real-time features?**
Read [09 Realtime Communication](./realtime-communication.md) and the Real-Time Updates section in [03 Execution Pipeline](./03-execution-pipeline.md).

**Working on agent execution or the daemon?**
Read [03 Execution Pipeline](./03-execution-pipeline.md), [11 Daemon Gateway Architecture](./daemon-gateway-architecture.md), and [13 Agent Pipeline](./agent-pipeline.md).

**Working on sandboxes?**
Read [04 Sandbox Lifecycle](./sandbox-lifecycle.md), [05 Sandbox Terminal](./sandbox-terminal.md), and [06 Sandbox Contract](./sandbox-contract.md).

**Working on the event bus or inter-service communication?**
Read [10 Event Bus Architecture](./event-bus-architecture.md), [14 Service Boundary Map](./service-boundary-map.md), and [15 Domain Service Split ADR](./domain-service-split-adr.md).

**Working on context/prompts?**
Read [12 Context Compilation Pipeline](./context-compilation-pipeline.md).

**Understanding the v3 evolution?**
Each of the first three docs (01, 02, 03) has a "Phase 12 Evolution (v3)" section at the end describing planned changes.
