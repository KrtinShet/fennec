# E13-S01: Tasks

## T1: Create agent adapter interface in `packages/daemon/src/types.ts`

- [ ] Define `IAgentAdapter` interface with methods:
  - `buildCommand(options: AgentSpawnOptions): string[]` -- construct CLI command and args
  - `parseOutput(line: string): AgentMessage | null` -- parse a line of stdout into normalized format
  - `getConfigDir(): string` -- return agent-specific config directory path (e.g., `~/.claude/`)
  - `getRequiredEnvVars(): string[]` -- list env vars the agent needs
- [ ] Define `AgentSpawnOptions` type: `{ prompt, sessionId?, workDir, envVars, model? }`
- [ ] Define `AgentMessage` normalized type: `{ type, content, sessionId?, toolCalls?, timestamp }`
- [ ] Define `AgentType` union: `"claude" | "gemini" | "codex" | "amp" | "opencode"`
- [ ] Add JSDoc comments to all interface methods

## T2: Refactor Claude adapter to implement the interface

- [ ] Update `packages/daemon/src/claude.ts` to implement `IAgentAdapter`
- [ ] Extract command building into `buildCommand()` method
- [ ] Extract output parsing into `parseOutput()` method
- [ ] Implement `getConfigDir()` returning `~/.claude/`
- [ ] Implement `getRequiredEnvVars()` returning Claude-specific vars
- [ ] Ensure existing tests still pass after refactoring
- [ ] Verify `--resume` and `--output-format stream-json` flags are correctly generated

## T3: Create agent registry

- [ ] Create `packages/daemon/src/registry.ts`
- [ ] Implement `AgentRegistry` class with `register(type, adapter)` and `get(type)` methods
- [ ] Register Claude adapter on initialization
- [ ] Throw descriptive error when requesting unregistered agent type
- [ ] Export singleton registry instance
- [ ] Add `listRegistered(): AgentType[]` method

## T4: Update daemon to select adapter based on agent type in message

- [ ] Modify daemon spawn logic to read agent type from incoming dispatch message
- [ ] Look up adapter from registry by agent type
- [ ] Use adapter's `buildCommand()` to construct the spawn command
- [ ] Use adapter's `parseOutput()` to process stdout lines
- [ ] Default to "claude" if no agent type is specified
- [ ] Log which adapter is being used for each spawn
