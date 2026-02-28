# E05-S01 Task Breakdown

## T1. Role Type System

- [ ] Define roles enum: `orchestrator`, `worker`, `validator`, `researcher`
- [ ] Each role maps to: agentPlugin (which CLI/agent), model (which LLM), runtimePlugin, extra args
- [ ] Create `RoleConfig` type: { role, agentPlugin, model?, runtimePlugin?, extraArgs? }
- [ ] Create `RoleMapping` type: Record<Role, RoleConfig>
- [ ] Store in `apps/daemon/src/services/role-config.ts`

## T2. Default Configuration

- [ ] Default mapping:
  - `orchestrator`: claude-code, model=opus, extraArgs=["--print"] (single-turn reasoning)
  - `worker`: claude-code, model=sonnet (default, cheapest capable)
  - `validator`: claude-code, model=sonnet, extraArgs=["--print"] (single-turn for analysis)
  - `researcher`: claude-code, model=haiku (fast, cheap for exploration)
- [ ] Configuration stored in daemon config (env-var overridable)
- [ ] Fallback: if specific model not available, use default agent plugin

## T3. Per-Project Overrides

- [ ] Add `roleConfig` jsonb column to `projects` table (nullable)
- [ ] `PATCH /api/projects/:id` accepts `roleConfig` partial overrides
- [ ] When executing for a project, merge: default config ← project overrides
- [ ] MCP: `fennec_execute` → projects.updateRoleConfig(projectId, overrides)

## T4. Per-Mission Overrides

- [ ] Mission `config` jsonb already includes model role config (from E02-S01)
- [ ] When starting a mission: merge: default ← project ← mission overrides
- [ ] Resolve final config before dispatching any tasks

## T5. Settings API

- [ ] `GET /api/settings/roles` — Get current default role config
- [ ] `PATCH /api/settings/roles` — Update default role config
- [ ] Validate: each role must reference a registered agent plugin
- [ ] Return: merged view showing defaults + overrides

## T6. Tests

- [ ] Unit tests for config merge (default ← project ← mission)
- [ ] Unit tests for validation (invalid plugin reference)
- [ ] Integration test: set project override → execute task → verify correct plugin used

---

Total Estimate: 1-2 days
