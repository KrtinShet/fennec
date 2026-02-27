# E02-S03 Acceptance Criteria — Agent-Chat Bridge

- [x] `POST /api/chat/threads/:id/spawn` starts an agent with thread context
- [x] `GET /api/chat/threads/:id/stream` returns SSE events with parsed agent output
- [x] `POST /api/chat/threads/:id/send` forwards user messages to running agent
- [x] Agent output is saved to `chat_messages` table when complete
- [x] SSE events include `text_delta`, `tool_use_start`, `tool_result`, `status`, `done`, `error`
- [x] Build passes: `pnpm build --filter @fennec/daemon`
