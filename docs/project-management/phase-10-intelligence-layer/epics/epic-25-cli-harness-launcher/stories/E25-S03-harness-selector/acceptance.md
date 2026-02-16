# E25-S03 Acceptance Criteria

## Outcome-Based Criteria

### AC1: All 5 harnesses appear in the web UI selector

- [ ] AgentHarnessSelector shows Claude Code, Gemini CLI, Codex CLI, Amp, and OpenCode
- [ ] Each has a name, description, and icon
- [ ] Harness IDs are consistent: `claude`, `gemini`, `codex`, `amp`, `opencode`

### AC2: Naming is consistent across the stack

- [ ] No references to `claude_code` remain in the web codebase (replaced with `claude`)
- [ ] DB `thread.agentType` uses `claude` (with backward-compat handling for existing data)
- [ ] Daemon `AgentType` matches web `HarnessId`

### AC3: Unconfigured harnesses are visually indicated

- [ ] Harnesses without required API keys show as "Not configured" in the selector
- [ ] Users can still select them (with a warning about needing to configure)
