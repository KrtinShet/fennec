# E05-S02 Task Breakdown

## T1. Model Router Service

- [ ] Create `apps/daemon/src/services/model-router.ts`
- [ ] `ModelRouter` class with constructor(pluginLoader, roleConfigService)
- [ ] `resolve(role, projectId?, missionId?)`: Returns resolved `{ agentPlugin, model, runtimePlugin, extraArgs }`
- [ ] Merge chain: default config ← project overrides ← mission overrides ← task overrides
- [ ] Validate resolved plugin exists in PluginLoader

## T2. TaskExecutor Integration

- [ ] Modify `task-executor.ts` to accept ModelRouter
- [ ] Before spawning agent: `const config = router.resolve("worker", projectId, missionId)`
- [ ] Use resolved `agentPlugin` and `runtimePlugin` instead of defaults
- [ ] Pass `model` and `extraArgs` to agent launch command
- [ ] If task has explicit `agentPlugin` override, use that (highest priority)

## T3. MissionEngine Integration

- [ ] Orchestrator brain uses: `router.resolve("orchestrator", projectId, missionId)`
- [ ] Validation runner uses: `router.resolve("validator", projectId, missionId)`
- [ ] Research queries (knowledge, scanning) use: `router.resolve("researcher", projectId, missionId)`
- [ ] Worker tasks use: `router.resolve("worker", projectId, missionId)`

## T4. Agent Plugin Model Support

- [ ] Ensure claude-code plugin supports `--model` flag for model selection
- [ ] Add `model` to `AgentSession` type (or pass via extraArgs)
- [ ] Verify codex, gemini, opencode plugins handle model selection if applicable

## T5. Tests

- [ ] Unit tests for resolve merge chain (all override levels)
- [ ] Unit tests for plugin validation (missing plugin → error)
- [ ] Integration test: execute task with role routing → correct plugin used
- [ ] Integration test: mission uses different models for orchestrator vs worker

---

Total Estimate: 2 days
