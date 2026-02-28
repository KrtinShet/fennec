# E05-S02 Acceptance Criteria

- [ ] ModelRouter resolves role→plugin config with full merge chain
- [ ] TaskExecutor uses resolved config for agent spawning
- [ ] MissionEngine routes orchestrator, validator, and worker to different models
- [ ] Per-task plugin overrides take highest priority
- [ ] Invalid plugin references produce clear errors
- [ ] Cost tracking reflects which model was used

## Verification Notes

- Configure project with custom role mapping
- Execute a mission and verify different models used per role
- Check cost events to confirm model attribution
