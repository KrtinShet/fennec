# E02-S03 Acceptance Criteria

- [ ] Orchestrator can create new tasks mid-mission
- [ ] Follow-up tasks are correctly inserted into milestones
- [ ] Dependency graph is updated without cycles
- [ ] Mission progress reflects both original and follow-up tasks
- [ ] File scope overlap detection prevents conflicts with running tasks
- [ ] `mission.task.added` event emitted on follow-up creation
- [ ] API and MCP return scope breakdown (original vs follow-up vs intervention)

## Verification Notes

- Simulate task failure → verify follow-up task created
- Check dependency graph integrity after insertion
- Verify mission progress counters are accurate
