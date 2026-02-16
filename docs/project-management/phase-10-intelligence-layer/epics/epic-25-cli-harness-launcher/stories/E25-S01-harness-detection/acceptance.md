# E25-S01 Acceptance Criteria

## Outcome-Based Criteria

### AC1: All 5 supported harnesses are defined in a shared registry

- [x] Harness metadata for Claude, Gemini, Codex, Amp, and OpenCode is defined in `@fennec/types`
- [x] Each entry includes binary name, config directory, required env vars, and capabilities

### AC2: Detection utility correctly identifies installed harnesses

- [x] Running detection on a machine with `claude` installed returns `installed: true` for Claude
- [x] Missing binaries return `installed: false`
- [x] Missing env vars return `configured: false` even if binary is installed

### AC3: `fennec harness list` displays harness status

- [x] Command outputs a formatted table of all 5 harnesses
- [x] Shows installed/configured status with clear indicators
- [x] Shows version when available
