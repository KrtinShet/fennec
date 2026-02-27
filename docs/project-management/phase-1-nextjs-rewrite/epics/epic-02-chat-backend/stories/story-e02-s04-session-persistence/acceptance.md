# E02-S04 Acceptance Criteria — Session Persistence

- [x] Chat threads store the Claude session ID for resume
- [x] Reopening a thread with a previous session resumes the conversation via `--resume`
- [x] Browser refresh reconnects to an active agent's SSE stream
- [x] Agent has access to previous conversation context on resume
- [x] Build passes: `pnpm build --filter @fennec/daemon`
