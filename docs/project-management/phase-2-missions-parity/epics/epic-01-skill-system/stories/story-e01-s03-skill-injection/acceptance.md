# E01-S03 Acceptance Criteria

- [ ] Relevant skills are automatically injected into agent system prompts when executing tasks
- [ ] Auto-invocable skills are matched by tag + keyword relevance scoring
- [ ] Non-auto-invocable skills are only injected when explicitly referenced
- [ ] Skill invocations are tracked in the database
- [ ] `skill.invoked` events appear on EventBus
- [ ] Composed skills inject their dependencies in correct order
- [ ] Circular composition is detected and prevented
- [ ] Max 3 skills per prompt (configurable) to avoid context bloat

## Verification Notes

- Execute a task for a project that has matching skills, verify system prompt contains skill content
- Check skill_invocations table after execution
- Test composed skill ordering
