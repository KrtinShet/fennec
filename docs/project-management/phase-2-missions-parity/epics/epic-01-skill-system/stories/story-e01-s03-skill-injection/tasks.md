# E01-S03 Task Breakdown

## T1. ContextBuilder Integration

- [ ] Modify `apps/daemon/src/executor/context-builder.ts` to accept SkillRegistry
- [ ] Add `injectSkills(taskDescription, projectId)` method
- [ ] Use `registry.matchForTask()` to find relevant skills (max 3 to avoid prompt bloat)
- [ ] Format skills into system prompt section: `## Available Skills\n### {skill.name}\n{skill.content}`
- [ ] Include skill file constraints and verification commands in prompt

## T2. Auto-Invocation Logic

- [ ] When `autoInvocable=true`, skill is automatically injected if match score exceeds threshold
- [ ] When `autoInvocable=false`, skill is only injected if explicitly referenced in task
- [ ] Implement relevance scoring: tag match (weight: 3), keyword match (weight: 1), description similarity (weight: 2)
- [ ] Threshold configurable via daemon config (default: 0.5 normalized score)

## T3. Invocation Tracking

- [ ] After agent completes, record which skills were injected to `skill_invocations` table
- [ ] Track: skillId, taskId, sessionId, invocationType, timestamp
- [ ] Emit `skill.invoked` event on EventBus
- [ ] Wire into knowledge indexer (skills used → future context)

## T4. Skill Composition

- [ ] Support `composedWith` field in SKILL.md frontmatter (list of skill names)
- [ ] When a composed skill is invoked, also inject its dependencies
- [ ] Prevent circular composition (detect cycles in composition graph)
- [ ] Order composed skills by dependency order in prompt

## T5. Tests

- [ ] Unit tests for relevance scoring (tag, keyword, threshold)
- [ ] Unit tests for skill composition cycle detection
- [ ] Integration test: create task with matching skill → verify skill appears in agent system prompt
- [ ] Integration test: verify invocation tracking after task completion

---

Total Estimate: 2 days
