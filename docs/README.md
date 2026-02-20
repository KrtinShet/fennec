# Fennec v2 Documentation

## Structure

```
docs/
├── README.md                  ← you are here
├── SELF-HOSTING-ROADMAP.md    — Self-hosting stages & gate criteria
├── system-design/             — Architecture, data model, APIs, observability
├── user-guide/                — Getting started, environment setup, CLI, threads
└── project-management/        — Phases 1-12, epics, stories, tasks, sprints
```

## Quick Links

### System Design (start here)

The [system-design/](./system-design/README.md) directory contains the full technical architecture, numbered for reading order:

| #   | Document                                                             | What it covers                             |
| --- | -------------------------------------------------------------------- | ------------------------------------------ |
| 01  | [Architecture Overview](./system-design/01-architecture-overview.md) | System topology, tech stack, key decisions |
| 02  | [Data Model](./system-design/02-data-model.md)                       | Database schema, ER diagrams, enums        |
| 03  | [Execution Pipeline](./system-design/03-execution-pipeline.md)       | Turn-based & task-based flows              |
| 04  | [Agent System](./system-design/04-agent-system.md)                   | Daemon, adapters, gateway                  |
| 05  | [Sandbox Environment](./system-design/05-sandbox-environment.md)     | Providers, lifecycle, contract             |
| 06  | [Realtime & Events](./system-design/06-realtime-and-events.md)       | WebSocket, event bus                       |
| 07  | [Authentication](./system-design/07-authentication.md)               | Auth stack, session, tokens                |
| 08  | [Context Compilation](./system-design/08-context-compilation.md)     | Context pipeline                           |
| 09  | [API Reference](./system-design/09-api-reference.md)                 | REST routes, protocols                     |
| 10  | [Observability](./system-design/10-observability.md)                 | Telemetry, metrics, dashboards             |
| 11  | [Operational](./system-design/11-operational.md)                     | Service split, boundaries, error handling  |
| 12  | [Future Specs](./system-design/12-future-specs.md)                   | Flow editor, terminal, deferred items      |

### User Guide

- [Getting Started](./user-guide/getting-started.md)
- [Environment Setup](./user-guide/environment-setup.md)
- [Threads](./user-guide/threads.md)
- [Agent Configuration](./user-guide/agent-configuration.md)
- [CLI](./user-guide/cli.md)

### Project Management

- [Phase Roadmap](./project-management/README.md) — All 12 phases, 47 epics, 24 sprints
- [Self-Hosting Roadmap](./SELF-HOSTING-ROADMAP.md) — Fix → Dogfood → Self-Host stages

### Operational Runbooks

- [Alerting Rules](./system-design/alerting-rules.md)
- [Dashboard Config](./system-design/dashboard-config.md)
- [Uptime Config](./system-design/uptime-config.md)
