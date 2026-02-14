# E13-S01: Acceptance Criteria

## Outcome-Based Criteria

### AC1: Agent adapters are pluggable

- [ ] New agent adapters can be added by implementing `IAgentAdapter` and registering
- [ ] No changes to daemon core logic are needed to add a new agent
- [ ] Interface enforces all required methods at compile time

### AC2: Claude adapter works unchanged after refactoring

- [ ] Daemon spawns Claude Code with correct flags (`-p`, `--output-format stream-json`, `--resume`)
- [ ] Output parsing produces the same normalized messages as before
- [ ] Session ID extraction still works
- [ ] Existing daemon tests pass without modification

### AC3: Daemon routes to correct adapter by type

- [ ] Dispatch message with `agentType: "claude"` uses Claude adapter
- [ ] Dispatch message with no agent type defaults to Claude adapter
- [ ] Dispatch message with unregistered type returns descriptive error
- [ ] Adapter type is logged for each spawn
