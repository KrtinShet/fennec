# E13-S03: Tasks

## T1: Create `packages/daemon/src/codex.ts` -- Codex CLI adapter with OpenAI auth

- [x] Create `CodexAdapter` class implementing `IAgentAdapter`
- [x] Implement `buildCommand()` for Codex CLI invocation
- [x] Implement `parseOutput()` for Codex stdout format
- [x] Implement `getConfigDir()` returning OpenAI config directory
- [x] Implement `getRequiredEnvVars()` returning `["OPENAI_API_KEY"]`
- [x] Handle Codex-specific flags for non-interactive mode
- [x] Register in agent registry

## T2: Create `packages/daemon/src/amp.ts` -- Amp CLI adapter

- [x] Create `AmpAdapter` class implementing `IAgentAdapter`
- [x] Implement `buildCommand()` for Amp CLI invocation
- [x] Implement `parseOutput()` with echoed user message filtering
- [x] Filter out messages where Amp echoes back the user's input
- [x] Map Amp output format to normalized `AgentMessage`
- [x] Implement `getConfigDir()` and `getRequiredEnvVars()`
- [x] Register in agent registry

## T3: Create `packages/daemon/src/opencode.ts` -- OpenCode CLI adapter

- [x] Create `OpenCodeAdapter` class implementing `IAgentAdapter`
- [x] Implement `buildCommand()` for OpenCode CLI invocation
- [x] Implement `parseOutput()` for OpenCode stdout format
- [x] Map OpenCode output to normalized `AgentMessage`
- [x] Implement `getConfigDir()` and `getRequiredEnvVars()`
- [x] Register in agent registry

## T4: Add credential/config file setup for each agent in sandbox setup.ts

- [x] Update `packages/sandbox/src/setup.ts` to accept agent type parameter
- [x] For Codex: write OpenAI API key to appropriate config location
- [x] For Amp: write Amp configuration files to sandbox
- [x] For OpenCode: write OpenCode configuration to sandbox
- [x] Ensure credential files have correct permissions in sandbox
- [x] Handle missing credentials gracefully (fail with descriptive error)
