# E02 - Chat Backend (Daemon)

Add chat capabilities to the Hono daemon — DB schema for threads/messages, CRUD routes, integration with agent-claude-code plugin for spawning chat agents, and session persistence via --resume.

## Priority

HIGH - Chat is the primary UX, everything depends on this backend

## Dependencies

- None (daemon changes are independent of Next.js scaffold)

## Sprint Coverage

- Sprint 1 (S01, S02)
- Sprint 2 (S03, S04)

## Stories

| Story ID | Story | Sprint | Planned Window | Status |
|----------|-------|--------|----------------|--------|
| E02-S01 | [Chat DB Schema](./stories/story-e02-s01-db-schema/README.md) | Sprint 1 | Week 2 Day 3 | Done |
| E02-S02 | [Thread CRUD Routes](./stories/story-e02-s02-thread-crud/README.md) | Sprint 1 | Week 2 Day 4-5 | Done |
| E02-S03 | [Agent-Chat Bridge](./stories/story-e02-s03-agent-chat-bridge/README.md) | Sprint 2 | Week 3 Day 1-3 | Done |
| E02-S04 | [Session Persistence](./stories/story-e02-s04-session-persistence/README.md) | Sprint 2 | Week 3 Day 4-5 | Done |

## Progress Snapshot (2026-02-27)

- [x] E02-S01 Chat DB Schema
- [x] E02-S02 Thread CRUD Routes
- [x] E02-S03 Agent-Chat Bridge
- [x] E02-S04 Session Persistence

## Story Folder

- [Story Index](./stories/README.md)
