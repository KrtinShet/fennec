# E13-S03: Tasks

## T1: Create `packages/daemon/src/codex.ts` -- Codex CLI adapter with OpenAI auth

- [ ] Create `CodexAdapter` class implementing `IAgentAdapter`
- [ ] Implement `buildCommand()` for Codex CLI invocation
- [ ] Implement `parseOutput()` for Codex stdout format
- [ ] Implement `getConfigDir()` returning OpenAI config directory
- [ ] Implement `getRequiredEnvVars()` returning `["OPENAI_API_KEY"]`
- [ ] Handle Codex-specific flags for non-interactive mode
- [ ] Register in agent registry

## T2: Create `packages/daemon/src/amp.ts` -- Amp CLI adapter

- [ ] Create `AmpAdapter` class implementing `IAgentAdapter`
- [ ] Implement `buildCommand()` for Amp CLI invocation
- [ ] Implement `parseOutput()` with echoed user message filtering
- [ ] Filter out messages where Amp echoes back the user's input
- [ ] Map Amp output format to normalized `AgentMessage`
- [ ] Implement `getConfigDir()` and `getRequiredEnvVars()`
- [ ] Register in agent registry

## T3: Create `packages/daemon/src/opencode.ts` -- OpenCode CLI adapter

- [ ] Create `OpenCodeAdapter` class implementing `IAgentAdapter`
- [ ] Implement `buildCommand()` for OpenCode CLI invocation
- [ ] Implement `parseOutput()` for OpenCode stdout format
- [ ] Map OpenCode output to normalized `AgentMessage`
- [ ] Implement `getConfigDir()` and `getRequiredEnvVars()`
- [ ] Register in agent registry

## T4: Add credential/config file setup for each agent in sandbox setup.ts

- [ ] Update `packages/sandbox/src/setup.ts` to accept agent type parameter
- [ ] For Codex: write OpenAI API key to appropriate config location
- [ ] For Amp: write Amp configuration files to sandbox
- [ ] For OpenCode: write OpenCode configuration to sandbox
- [ ] Ensure credential files have correct permissions in sandbox
- [ ] Handle missing credentials gracefully (fail with descriptive error)
