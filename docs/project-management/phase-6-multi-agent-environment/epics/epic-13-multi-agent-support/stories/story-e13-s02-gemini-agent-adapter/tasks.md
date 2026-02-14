# E13-S02: Tasks

## T1: Create `packages/daemon/src/gemini.ts` -- Gemini CLI command builder

- [ ] Create `GeminiAdapter` class implementing `IAgentAdapter`
- [ ] Implement `buildCommand()` to construct Gemini CLI invocation
- [ ] Handle Gemini CLI flags for non-interactive/scripted mode
- [ ] Support model selection via options
- [ ] Handle `GOOGLE_GEMINI_BASE_URL` env var for proxy mode
- [ ] Implement `getConfigDir()` returning `~/.gemini/`

## T2: Implement Gemini output parsing (delta-accumulation) into normalized format

- [ ] Implement `parseOutput()` for Gemini's stdout format
- [ ] Handle delta-accumulation pattern (partial outputs that build up)
- [ ] Map Gemini output types to normalized `AgentMessage` format
- [ ] Extract tool calls from Gemini output if applicable
- [ ] Handle Gemini-specific error output format
- [ ] Handle streaming vs non-streaming output modes

## T3: Handle GOOGLE_GEMINI_BASE_URL for proxy mode

- [ ] Check for `GOOGLE_GEMINI_BASE_URL` in environment variables
- [ ] Pass base URL to Gemini CLI as appropriate flag or env var
- [ ] Implement `getRequiredEnvVars()` returning Gemini-specific env vars
- [ ] Document proxy mode configuration requirements
- [ ] Handle missing base URL gracefully (use default Gemini endpoint)

## T4: Handle Gemini-specific credential setup

- [ ] Implement credential file writing to `~/.gemini/` directory
- [ ] Support Google API key credential format
- [ ] Support OAuth credential format if applicable
- [ ] Register Gemini adapter in agent registry
- [ ] Add integration test stub for Gemini adapter
