# E05-S01 Acceptance Criteria

- [ ] Four roles defined: orchestrator, worker, validator, researcher
- [ ] Each role has default model/plugin configuration
- [ ] Per-project overrides can customize role assignments
- [ ] Per-mission overrides take highest precedence
- [ ] Settings API returns merged role configuration
- [ ] Invalid plugin references rejected with clear errors

## Verification Notes

- Set a project role override and verify it takes effect on next execution
- Check settings API returns correct merged config
