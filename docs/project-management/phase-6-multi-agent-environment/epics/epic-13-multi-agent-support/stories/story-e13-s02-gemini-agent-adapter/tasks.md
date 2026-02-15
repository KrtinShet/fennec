# E13-S02: Tasks

## T1: Create `packages/daemon/src/gemini.ts` -- Gemini CLI command builder

- [x] Create `GeminiAdapter` class implementing `IAgentAdapter`
- [x] Implement `buildCommand()` to construct Gemini CLI invocation
- [x] Handle Gemini CLI flags for non-interactive/scripted mode
- [x] Support model selection via options
- [x] Handle `GOOGLE_GEMINI_BASE_URL` env var for proxy mode
- [x] Implement `getConfigDir()` returning `~/.gemini/`

## T2: Implement Gemini output parsing (delta-accumulation) into normalized format

- [x] Implement `parseOutput()` for Gemini's stdout format
- [x] Handle delta-accumulation pattern (partial outputs that build up)
- [x] Map Gemini output types to normalized `AgentMessage` format
- [x] Extract tool calls from Gemini output if applicable
- [x] Handle Gemini-specific error output format
- [x] Handle streaming vs non-streaming output modes

## T3: Handle GOOGLE_GEMINI_BASE_URL for proxy mode

- [x] Check for `GOOGLE_GEMINI_BASE_URL` in environment variables
- [x] Pass base URL to Gemini CLI as appropriate flag or env var
- [x] Implement `getRequiredEnvVars()` returning Gemini-specific env vars
- [x] Document proxy mode configuration requirements
- [x] Handle missing base URL gracefully (use default Gemini endpoint)

## T4: Handle Gemini-specific credential setup

- [x] Implement credential file writing to `~/.gemini/` directory
- [x] Support Google API key credential format
- [x] Support OAuth credential format if applicable
- [x] Register Gemini adapter in agent registry
- [x] Add integration test stub for Gemini adapter
