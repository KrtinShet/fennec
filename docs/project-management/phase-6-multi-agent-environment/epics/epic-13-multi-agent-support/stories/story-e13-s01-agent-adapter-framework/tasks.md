# E13-S01: Tasks

## T1: Create agent adapter interface in `packages/daemon/src/types.ts`

- [x] Define `IAgentAdapter` interface with methods:
  - `buildCommand(options: AgentSpawnOptions): string[]` -- construct CLI command and args
  - `parseOutput(line: string): AgentMessage | null` -- parse a line of stdout into normalized format
  - `getConfigDir(): string` -- return agent-specific config directory path (e.g., `~/.claude/`)
  - `getRequiredEnvVars(): string[]` -- list env vars the agent needs
- [x] Define `AgentSpawnOptions` type: `{ prompt, sessionId?, workDir, envVars, model? }`
- [x] Define `AgentMessage` normalized type: `{ type, content, sessionId?, toolCalls?, timestamp }`
- [x] Define `AgentType` union: `"claude" | "gemini" | "codex" | "amp" | "opencode"`
- [x] Add JSDoc comments to all interface methods

## T2: Refactor Claude adapter to implement the interface

- [x] Update `packages/daemon/src/claude.ts` to implement `IAgentAdapter`
- [x] Extract command building into `buildCommand()` method
- [x] Extract output parsing into `parseOutput()` method
- [x] Implement `getConfigDir()` returning `~/.claude/`
- [x] Implement `getRequiredEnvVars()` returning Claude-specific vars
- [x] Ensure existing tests still pass after refactoring
- [x] Verify `--resume` and `--output-format stream-json` flags are correctly generated

## T3: Create agent registry

- [x] Create `packages/daemon/src/registry.ts`
- [x] Implement `AgentRegistry` class with `register(type, adapter)` and `get(type)` methods
- [x] Register Claude adapter on initialization
- [x] Throw descriptive error when requesting unregistered agent type
- [x] Export singleton registry instance
- [x] Add `listRegistered(): AgentType[]` method

## T4: Update daemon to select adapter based on agent type in message

- [x] Modify daemon spawn logic to read agent type from incoming dispatch message
- [x] Look up adapter from registry by agent type
- [x] Use adapter's `buildCommand()` to construct the spawn command
- [x] Use adapter's `parseOutput()` to process stdout lines
- [x] Default to "claude" if no agent type is specified
- [x] Log which adapter is being used for each spawn
