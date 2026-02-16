# E25-S03 Task Breakdown

## T1: Normalize Harness Naming

- [x] Rename `claude_code` → `claude` in `apps/web/src/components/agent-harness-selector.tsx`
- [x] Update `AgentHarness` type in `apps/web/src/types/` to match `HarnessId` from `@fennec/types`
- [x] Add migration or data fix for any stored `claude_code` values in DB thread.agentType
- [x] Update `resolveAgentType()` in daemon to handle both `claude` and `claudeCode` during transition

## T2: Add Missing Harnesses to UI

- [x] Add Gemini, Amp, and OpenCode to the `HARNESSES` array in `agent-harness-selector.tsx`
- [x] Import harness metadata from `@fennec/types` (name, description) instead of hardcoding
- [x] Add appropriate icons for each harness (use generic bot icon for Amp/OpenCode if no brand icon)
- [x] Remove or repurpose the `custom` harness option (replace with "Other" or keep as extension point)

## T3: Harness Availability in UI

- [x] Add optional "availability" indicator in the selector showing which harnesses are configured
- [x] The API should expose a `GET /harnesses` endpoint (or include in workspace settings) listing available harnesses with their configuration status
- [x] Disabled harnesses show as greyed out with "Not configured" tooltip

## T4: Testing

- [x] Verify web type matches daemon type for all 5 harnesses
- [x] Test selector renders all 5 options with correct names and descriptions
- [x] Test backward compatibility: existing threads with `claude_code` still work

---

Total Estimate: 1.5 days
