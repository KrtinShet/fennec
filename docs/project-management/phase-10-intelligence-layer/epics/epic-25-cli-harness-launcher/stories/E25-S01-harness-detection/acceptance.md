# E25-S01 Acceptance Criteria

## Outcome-Based Criteria

### AC1: All 5 supported harnesses are defined in a shared registry

- [ ] Harness metadata for Claude, Gemini, Codex, Amp, and OpenCode is defined in `@fennec/types`
- [ ] Each entry includes binary name, config directory, required env vars, and capabilities

### AC2: Detection utility correctly identifies installed harnesses

- [ ] Running detection on a machine with `claude` installed returns `installed: true` for Claude
- [ ] Missing binaries return `installed: false`
- [ ] Missing env vars return `configured: false` even if binary is installed

### AC3: `fennec harness list` displays harness status

- [ ] Command outputs a formatted table of all 5 harnesses
- [ ] Shows installed/configured status with clear indicators
- [ ] Shows version when available
