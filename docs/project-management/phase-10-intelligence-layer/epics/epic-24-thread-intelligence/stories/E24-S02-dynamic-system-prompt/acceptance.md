# E24-S02 Acceptance Criteria

## Outcome-Based Criteria

### AC1: Dynamic system prompt reaches the agent process

- [ ] When a thread message triggers agent dispatch, the Claude CLI process receives the context-compiled system prompt (not the old hardcoded 3-line prompt)
- [ ] The system prompt content is visible in the agent's `--system-prompt` flag or equivalent configuration

### AC2: All 5 adapters support dynamic system prompts

- [ ] Claude adapter uses `options.systemPrompt` in `buildCommand()`
- [ ] Gemini adapter uses `options.systemPrompt` in `buildCommand()`
- [ ] Codex adapter uses `options.systemPrompt` in `buildCommand()`
- [ ] Amp adapter uses `options.systemPrompt` in `buildCommand()`
- [ ] OpenCode adapter uses `options.systemPrompt` in `buildCommand()`

### AC3: Backward compatibility is maintained

- [ ] Daemon messages without a `systemPrompt` field are accepted without validation errors
- [ ] When `systemPrompt` is not provided, each adapter falls back to a sensible default prompt
- [ ] Existing tests continue to pass without modification (or with minimal adaptation)

### AC4: The hardcoded prompt is removed

- [ ] The `const systemPrompt = ...` line in `packages/daemon/src/adapters/claude.ts` is removed
- [ ] No adapter contains a multi-sentence hardcoded system prompt (only minimal fallback defaults remain)
