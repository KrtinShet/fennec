# E24-S02 Task Breakdown

## T1: Daemon Protocol Update

- [ ] Add `systemPrompt: z.string().optional()` to `DaemonMessageClaudeSchema` in `packages/daemon/src/shared.ts`
- [ ] Add `systemPrompt?: string` to `AgentSpawnOptions` in `packages/daemon/src/adapter.types.ts`
- [ ] Update the `DaemonMessageClaude` TypeScript type (inferred from schema) so downstream code sees the new field

## T2: Daemon Core Passthrough

- [ ] In `packages/daemon/src/daemon.ts`, extract `systemPrompt` from the parsed incoming message
- [ ] Pass `systemPrompt` into the `adapter.buildCommand()` call via `AgentSpawnOptions`
- [ ] Log the system prompt length (not content) at info level for observability

## T3: Claude Adapter Update

- [ ] In `packages/daemon/src/adapters/claude.ts`, remove the hardcoded `systemPrompt` constant at the top of the file
- [ ] Update `buildCommand()` to use `options.systemPrompt` if provided; fall back to a minimal default prompt ("You are Fennec, a coding agent. Use git and gh CLI to orient yourself.") if not provided
- [ ] Write the system prompt to the `--system-prompt` CLI flag (or equivalent mechanism for Claude Code CLI)

## T4: Gemini Adapter Update

- [ ] In `packages/daemon/src/adapters/gemini.ts`, update `buildCommand()` to accept and forward `options.systemPrompt`
- [ ] Apply the same fallback pattern: use dynamic prompt if provided, otherwise a sensible default
- [ ] Map `systemPrompt` to whatever flag or config file Gemini CLI uses for system instructions

## T5: Codex Adapter Update

- [ ] In `packages/daemon/src/adapters/codex.ts`, update `buildCommand()` to accept and forward `options.systemPrompt`
- [ ] Apply the same fallback pattern as Claude adapter

## T6: Amp Adapter Update

- [ ] In `packages/daemon/src/adapters/amp.ts`, update `buildCommand()` to accept and forward `options.systemPrompt`
- [ ] Apply the same fallback pattern as Claude adapter

## T7: OpenCode Adapter Update

- [ ] In `packages/daemon/src/adapters/opencode.ts`, update `buildCommand()` to accept and forward `options.systemPrompt`
- [ ] Apply the same fallback pattern as Claude adapter

## T8: API-Side Wiring

- [ ] In `apps/api/src/services/turn-processor.ts`, include the `systemPrompt` field from `compileContext()` in the daemon socket message payload
- [ ] In `apps/api/src/services/queue.ts`, include the `systemPrompt` field from `compileContext()` in the daemon socket message payload
- [ ] Verify the field name matches the Zod schema key in `DaemonMessageClaudeSchema`

## T9: Testing

- [ ] Unit test: `DaemonMessageClaudeSchema` parses messages with and without `systemPrompt`
- [ ] Unit test: Claude adapter `buildCommand()` uses dynamic prompt when provided
- [ ] Unit test: Claude adapter `buildCommand()` falls back to default when `systemPrompt` is undefined
- [ ] Integration test: send a daemon message with `systemPrompt` and verify the spawned command includes it
- [ ] Verify backward compatibility: existing daemon messages without `systemPrompt` still work

---

Total Estimate: 2.5 days
