# E25-S01 Task Breakdown

## T1: Shared Harness Metadata Types

- [x] Create `packages/types/src/harness.ts` with `HarnessId`, `HarnessMetadata`, and `HarnessInfo` types
- [x] `HarnessId`: `"claude" | "gemini" | "codex" | "amp" | "opencode"`
- [x] `HarnessMetadata`: `{ id, name, binary, configDir, requiredEnvVars, description, supportsResume }`
- [x] `HarnessInfo`: extends metadata with `{ installed, configured, version? }`
- [x] Export from `@fennec/types`

## T2: Harness Registry

- [x] Create `packages/types/src/harness-registry.ts` (or a new `packages/harness-registry/` if coupling is a concern)
- [x] Define the 5 built-in harness definitions with binary names, config dirs, required env vars extracted from daemon adapters:
  - claude: binary `claude`, configDir `~/.claude/`, env `ANTHROPIC_API_KEY`
  - gemini: binary `gemini`, configDir `~/.gemini/`, env `GOOGLE_API_KEY`
  - codex: binary `codex`, configDir `~/.codex/`, env `OPENAI_API_KEY`
  - amp: binary `amp`, configDir `~/.amp/`, env `AMP_API_KEY`
  - opencode: binary `opencode`, configDir `~/.config/opencode/`, env: none
- [x] Export registry as a constant array from `@fennec/types`

## T3: Detection Utility

- [x] Create `apps/cli/src/lib/harness.ts` with `detectInstalledHarnesses()` function
- [x] Check `which <binary>` for each known harness (returns installed: true/false)
- [x] Check config directory exists (e.g., `~/.claude/` exists)
- [x] Check required env vars are set
- [x] Optionally run `<binary> --version` to get version string
- [x] Return `HarnessInfo[]` with installed/configured status

## T4: CLI Command

- [x] Create `apps/cli/src/commands/harness.ts` with `fennec harness list` command
- [x] Display table of harnesses: name, binary, installed (✓/✗), configured (✓/✗), version
- [x] Register command in `apps/cli/src/index.ts`

## T5: Testing

- [x] Unit test: harness detection with mocked `which` and `fs.existsSync`
- [x] Unit test: registry contains all 5 harness definitions with correct metadata

---

Total Estimate: 3 days
