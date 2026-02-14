# E13-S02: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Daemon can spawn Gemini CLI

- [ ] `buildCommand()` produces a valid Gemini CLI command with correct flags
- [ ] Daemon successfully spawns the Gemini process
- [ ] Working directory and environment variables are correctly set

### AC2: Gemini output is parsed into normalized format

- [ ] Gemini stdout is parsed into `AgentMessage` objects
- [ ] Text output, tool calls, and results are correctly categorized
- [ ] Delta-accumulation produces complete messages

### AC3: Messages are delivered in normalized format

- [ ] Gemini messages match the same `AgentMessage` shape as Claude messages
- [ ] API and WebSocket consumers see no difference in message format
- [ ] Thread view renders Gemini output correctly

### AC4: Proxy mode works via GOOGLE_GEMINI_BASE_URL

- [ ] Setting `GOOGLE_GEMINI_BASE_URL` routes Gemini requests through the proxy
- [ ] Unset base URL uses the default Gemini endpoint
