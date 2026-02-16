# E25-S01 Task Breakdown

## T1: Shared Harness Metadata Types

- [ ] Create `packages/types/src/harness.ts` with `HarnessId`, `HarnessMetadata`, and `HarnessInfo` types
- [ ] `HarnessId`: `"claude" | "gemini" | "codex" | "amp" | "opencode"`
- [ ] `HarnessMetadata`: `{ id, name, binary, configDir, requiredEnvVars, description, supportsResume }`
- [ ] `HarnessInfo`: extends metadata with `{ installed, configured, version? }`
- [ ] Export from `@fennec/types`

## T2: Harness Registry

- [ ] Create `packages/types/src/harness-registry.ts` (or a new `packages/harness-registry/` if coupling is a concern)
- [ ] Define the 5 built-in harness definitions with binary names, config dirs, required env vars extracted from daemon adapters:
  - claude: binary `claude`, configDir `~/.claude/`, env `ANTHROPIC_API_KEY`
  - gemini: binary `gemini`, configDir `~/.gemini/`, env `GOOGLE_API_KEY`
  - codex: binary `codex`, configDir `~/.codex/`, env `OPENAI_API_KEY`
  - amp: binary `amp`, configDir `~/.amp/`, env `AMP_API_KEY`
  - opencode: binary `opencode`, configDir `~/.config/opencode/`, env: none
- [ ] Export registry as a constant array from `@fennec/types`

## T3: Detection Utility

- [ ] Create `apps/cli/src/lib/harness.ts` with `detectInstalledHarnesses()` function
- [ ] Check `which <binary>` for each known harness (returns installed: true/false)
- [ ] Check config directory exists (e.g., `~/.claude/` exists)
- [ ] Check required env vars are set
- [ ] Optionally run `<binary> --version` to get version string
- [ ] Return `HarnessInfo[]` with installed/configured status

## T4: CLI Command

- [ ] Create `apps/cli/src/commands/harness.ts` with `fennec harness list` command
- [ ] Display table of harnesses: name, binary, installed (✓/✗), configured (✓/✗), version
- [ ] Register command in `apps/cli/src/index.ts`

## T5: Testing

- [ ] Unit test: harness detection with mocked `which` and `fs.existsSync`
- [ ] Unit test: registry contains all 5 harness definitions with correct metadata

---

Total Estimate: 3 days
