# E25-S03 Acceptance Criteria

## Outcome-Based Criteria

### AC1: All 5 harnesses appear in the web UI selector

- [x] AgentHarnessSelector shows Claude Code, Gemini CLI, Codex CLI, Amp, and OpenCode
- [x] Each has a name, description, and icon
- [x] Harness IDs are consistent: `claude`, `gemini`, `codex`, `amp`, `opencode`

### AC2: Naming is consistent across the stack

- [x] No references to `claude_code` remain in the web codebase (replaced with `claude`)
- [x] DB `thread.agentType` uses `claude` (with backward-compat handling for existing data)
- [x] Daemon `AgentType` matches web `HarnessId`

### AC3: Unconfigured harnesses are visually indicated

- [x] Harnesses without required API keys show as "Not configured" in the selector
- [x] Users can still select them (with a warning about needing to configure)
