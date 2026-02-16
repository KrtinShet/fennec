# E25: CLI Harness Launcher

## Overview

Build the `fennec launch <harness>` command — like `ollama launch` but for AI coding agents. Users pick their harness (Claude Code, Codex, Amp, Gemini, OpenCode), and Fennec spawns an interactive TTY session pre-loaded with workspace context. Align the web UI harness selector with all 5 supported harnesses.

## Priority

HIGH — Core differentiator; makes Fennec harness-agnostic.

## Dependencies

- Phase 6-9 foundation (CLI infrastructure, daemon adapters, session sync)

## Stories

| ID      | Story                                                                         | Estimate       | Status      |
| ------- | ----------------------------------------------------------------------------- | -------------- | ----------- |
| E25-S01 | [Harness Detection & Registry](./stories/E25-S01-harness-detection/README.md) | Week 2 Day 1-3 | Not Started |
| E25-S02 | [fennec launch Command](./stories/E25-S02-fennec-launch/README.md)            | Week 4 Day 1-4 | Not Started |
| E25-S03 | [Harness Selector Alignment](./stories/E25-S03-harness-selector/README.md)    | Week 4 Day 4-5 | Not Started |

## Sprint Coverage

- SPR-12 (Intelligence Foundation): E25-S01
- SPR-13 (Execution Loop & CLI): E25-S02, E25-S03

## Technical Notes

- 5 daemon adapters exist: Claude, Gemini, Codex, Amp, OpenCode — all with `IAgentAdapter` interface
- Adapter metadata (binary name, config dir, required env vars) is locked in daemon package — needs extraction to shared registry
- Web UI shows only 3 harnesses (claude_code, codex, custom) — needs alignment with all 5
- Naming mismatch: web uses `claude_code`, daemon/DB uses `claude`
- `fennec launch` must spawn INTERACTIVE sessions (TTY passthrough), NOT headless like daemon
- Post-session sync: detect .jsonl files created during session → sync transcript → release lock
