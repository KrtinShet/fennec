# Phase 1 — Next.js Rewrite

## Overview

Replace the current Vite SPA (`apps/web`) with a Next.js 15 App Router application (`apps/web-next/`). Add chat-driven SDLC, artifact system, and real-time agent streaming. Build in parallel, swap when ready.

## Success Criteria

- [ ] Next.js app builds and serves all routes from `docs/architecture/next-js-rewrite.md`
- [ ] Chat interface can brainstorm, generate artifacts, and spawn execution agents
- [ ] All existing views (Mission Control, Kanban, Ideas, etc.) are ported
- [ ] Agent output streams into chat conversations in real-time
- [ ] Planning/execution mode guardrails prevent unintended task creation

## Epics

| Epic | Name | Stories | Sprint Coverage | Status |
|------|------|---------|----------------|--------|
| E01 | [Next.js Scaffold + Infrastructure](./epics/epic-01-nextjs-scaffold/README.md) | 4 | SPR-01 | Planned |
| E02 | [Chat Backend (Daemon)](./epics/epic-02-chat-backend/README.md) | 4 | SPR-01, SPR-02 | Planned |
| E03 | [Chat Frontend](./epics/epic-03-chat-frontend/README.md) | 4 | SPR-02 | Planned |
| E04 | [Artifact System + Universal Context Panel](./epics/epic-04-artifact-system/README.md) | 3 | SPR-03 | Planned |
| E05 | [Port Existing Views](./epics/epic-05-port-existing-views/README.md) | 4 | SPR-03, SPR-04 | Planned |
| E06 | [SDLC Chat Integration](./epics/epic-06-sdlc-chat-integration/README.md) | 3 | SPR-04 | Planned |
| E07 | [Agent Streaming in Chat](./epics/epic-07-agent-streaming/README.md) | 3 | SPR-05 | Planned |

**Total: 25 stories across 7 epics, 5 sprints (10 weeks)**

## Dependency Graph

```
E01 (Scaffold) ─────────┐
                         ├──→ E03 (Chat Frontend) ──→ E06 (SDLC Integration)
E02 (Chat Backend) ──────┘                        ──→ E07 (Agent Streaming)
                         ┌──→ E04 (Artifacts)
E01 (Scaffold) ──────────┤
                         └──→ E05 (Port Views)
```

E01 and E02 are foundations — everything else depends on them. E03 unblocks both E06 and E07. E04 and E05 can run in parallel after E01.

## Sprint Summary

| Sprint | Weeks | Focus | Stories |
|--------|-------|-------|---------|
| [SPR-01](./sprints/sprint-01-foundation/README.md) | 1-2 | Foundation: scaffold + DB + first routes | 6 |
| [SPR-02](./sprints/sprint-02-chat-core/README.md) | 3-4 | Chat: backend bridge + full frontend | 6 |
| [SPR-03](./sprints/sprint-03-artifacts-port/README.md) | 5-6 | Artifacts + begin porting views | 5 |
| [SPR-04](./sprints/sprint-04-sdlc-integration/README.md) | 7-8 | Finish port + SDLC chat integration | 5 |
| [SPR-05](./sprints/sprint-05-agent-streaming-polish/README.md) | 9-10 | Agent streaming + polish + cutover | 3 |

## Navigation

- [Epic Backlog](./epics/README.md)
- [Sprint Index](./sprints/README.md)
- [Architecture Decisions](../../architecture/next-js-rewrite.md)
