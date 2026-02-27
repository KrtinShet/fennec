# Sprint 2 - Chat Core

## Status: Done

## Scope

- Sprint ID: SPR-02
- Duration: Weeks 3-4
- Goal: Complete the chat backend (agent bridge + session persistence) and build the full chat frontend with streaming

## Committed Stories

| Story ID | Story | Epic | Planned Window |
|----------|-------|------|----------------|
| E02-S03 | [Agent-Chat Bridge](../../epics/epic-02-chat-backend/stories/story-e02-s03-agent-chat-bridge/tasks.md) | E02 | Week 3 Day 1-3 |
| E02-S04 | [Session Persistence](../../epics/epic-02-chat-backend/stories/story-e02-s04-session-persistence/tasks.md) | E02 | Week 3 Day 4-5 |
| E03-S01 | [Chat Layout](../../epics/epic-03-chat-frontend/stories/story-e03-s01-chat-layout/tasks.md) | E03 | Week 3 Day 3-5 |
| E03-S02 | [Message Rendering](../../epics/epic-03-chat-frontend/stories/story-e03-s02-message-rendering/tasks.md) | E03 | Week 4 Day 1-2 |
| E03-S03 | [Tool Call Rendering](../../epics/epic-03-chat-frontend/stories/story-e03-s03-tool-call-rendering/tasks.md) | E03 | Week 4 Day 3-4 |
| E03-S04 | [Streaming + Thread Management](../../epics/epic-03-chat-frontend/stories/story-e03-s04-streaming-threads/tasks.md) | E03 | Week 4 Day 4-5 |

## Exit Criteria

- [x] Chat spawns an agent via `agent-claude-code` plugin and streams JSONL output to browser via SSE
- [x] User can send messages to a running agent via stdin bridge
- [x] Chat sessions persist and can be resumed with `--resume`
- [x] Chat UI renders markdown, code blocks with syntax highlighting, and tool calls as collapsible cards
- [x] Thread sidebar shows create/rename/delete/switch
- [x] Real-time streaming works — message parts render as they arrive

## Detailed Plan

- [Execution Plan](./execution-plan.md)
