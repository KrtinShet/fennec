# E24-S02 Acceptance Criteria

## Outcome-Based Criteria

### AC1: Dynamic system prompt reaches the agent process

- [x] When a thread message triggers agent dispatch, the Claude CLI process receives the context-compiled system prompt (not the old hardcoded 3-line prompt)
- [x] The system prompt content is visible in the agent's `--system-prompt` flag or equivalent configuration

### AC2: All 5 adapters support dynamic system prompts

- [x] Claude adapter uses `options.systemPrompt` in `buildCommand()`
- [x] Gemini adapter uses `options.systemPrompt` in `buildCommand()`
- [x] Codex adapter uses `options.systemPrompt` in `buildCommand()`
- [x] Amp adapter uses `options.systemPrompt` in `buildCommand()`
- [x] OpenCode adapter uses `options.systemPrompt` in `buildCommand()`

### AC3: Backward compatibility is maintained

- [x] Daemon messages without a `systemPrompt` field are accepted without validation errors
- [x] When `systemPrompt` is not provided, each adapter falls back to a sensible default prompt
- [x] Existing tests continue to pass without modification (or with minimal adaptation)

### AC4: The hardcoded prompt is removed

- [x] The `const systemPrompt = ...` line in `packages/daemon/src/adapters/claude.ts` is removed
- [x] No adapter contains a multi-sentence hardcoded system prompt (only minimal fallback defaults remain)
